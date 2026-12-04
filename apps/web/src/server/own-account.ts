import "server-only";
import { PUBLIC_NAME } from "@website/domain/shared";
import { z } from "zod";
import {
  GOOGLE_PROVIDER as GOOGLE,
  isRecentSignIn,
  type LinkedProvider,
  type OwnAccountAdmin,
  type PasskeyStore,
  type VerifiedIdentity,
} from "@website/auth";
import type { AccountCloser } from "@website/db";
import type { EmailCodeKind, SqlAccountEmailStore, SqlMemberProfileStore } from "@website/db/sql";
import { PhoneE164Schema } from "@website/domain/members";
import type { Message } from "@website/domain/messaging";
import type { SecurityEvent } from "@website/observability";

export const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;
/** Typed by the person to switch the delete button on. */
export const CLOSE_CONFIRMATION = "DELETE ACCOUNT";

export type AccountOwner = Pick<VerifiedIdentity, "uid" | "email" | "emailVerified" | "authTime">;

export interface OwnAccountDeps {
  readonly admin: OwnAccountAdmin;
  readonly emails: Pick<SqlAccountEmailStore, "get" | "issueCode" | "checkCode" | "remove">;
  readonly passkeys: Pick<PasskeyStore, "listByUser" | "remove">;
  readonly profiles: Pick<SqlMemberProfileStore, "findByUserId" | "remove" | "verifyWhatsapp">;
  readonly signatures: { remove(uid: string): Promise<string | null> };
  readonly users: AccountCloser;
  readonly storage: { remove(path: string): Promise<void> };
  readonly send: (message: Message, key: string) => Promise<unknown>;
  readonly hash: (uid: string, code: string) => string;
  readonly randomInt: (max: number) => number;
  /** Codes sent to this address today are within the daily limit (any account, any IP). */
  readonly withinLimit: (email: string) => Promise<boolean>;
  readonly now: () => Date;
  /** Every change to how the person signs in is logged (docs/security.md). */
  readonly securityEvent: (event: SecurityEvent) => void;
}

export interface PasskeyRow {
  readonly id: string;
  readonly name: string;
  readonly device: string;
  readonly createdAt: Date;
  readonly lastUsedAt: Date | null;
}

export interface AccountOverview {
  readonly google: LinkedProvider | null;
  readonly createdAt: Date | null;
  readonly primary: { readonly email: string | null; readonly verified: boolean };
  readonly backup: { readonly email: string; readonly verified: boolean } | null;
  readonly pending: { readonly kind: EmailCodeKind; readonly email: string } | null;
  readonly passkeys: readonly PasskeyRow[];
}

type Refusal = "signin" | "reauthenticate";
type Result<E extends string, T = object> = ({ ok: true } & T) | { ok: false; error: Refusal | E };

const CodeRequest = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.enum(["primary", "backup"]),
      email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    })
    .strict(),
  z.object({ kind: z.literal("whatsapp"), number: PhoneE164Schema }).strict(),
]);
const CodeAnswer = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
const CloseInput = z.object({ confirm: z.string() }).strict();

export function createOwnAccount(deps: OwnAccountDeps) {
  const recent = (owner: AccountOwner) => isRecentSignIn(owner, deps.now().getTime() / 1000);
  /**
   * Moving the sign-in address, dropping a sign-in method and closing the account need a sign-in in the
   * last 15 min; the backup e-mail, WhatsApp and code confirmation only need a sign-in.
   */
  const allowed = (owner: AccountOwner | null, needsRecent = true): AccountOwner | Refusal =>
    !owner ? "signin" : needsRecent && !recent(owner) ? "reauthenticate" : owner;

  const requestWhatsappCode = async (
    me: AccountOwner,
    number: string,
  ): Promise<Result<"whatsapp_same" | "limit" | "profile" | "failed", { email: string }>> => {
    const profile = await deps.profiles.findByUserId(me.uid);
    if (!profile) return { ok: false, error: "profile" };
    if (profile.whatsappVerifiedAt && profile.whatsappNumber === number) {
      return { ok: false, error: "whatsapp_same" };
    }
    if (!(await deps.withinLimit(number))) return { ok: false, error: "limit" };
    const code = String(deps.randomInt(1_000_000)).padStart(6, "0");
    const expiresAt = new Date(deps.now().getTime() + EMAIL_CODE_TTL_MS);
    await deps.emails.issueCode(me.uid, {
      kind: "whatsapp",
      email: number,
      codeHash: deps.hash(me.uid, code),
      expiresAt,
    });
    const text = `Kode verifikasi WhatsApp ${PUBLIC_NAME.short}: ${code}\nBerlaku 15 menit.\n\nYour ${PUBLIC_NAME.short} WhatsApp verification code: ${code}\nIt is valid for 15 minutes. If you did not ask for it, ignore this message.`;
    const status = await deps.send(
      { channel: "whatsapp", to: number, subject: "", text, html: "" },
      `whatsapp-code:${me.uid}:${expiresAt.getTime()}`,
    );
    return status === "failed" ? { ok: false, error: "failed" } : { ok: true, email: number };
  };

  return {
    async overview(owner: AccountOwner): Promise<AccountOverview> {
      const [details, emails, passkeys] = await Promise.all([
        deps.admin.details(owner.uid),
        deps.emails.get(owner.uid),
        deps.passkeys.listByUser(owner.uid),
      ]);
      return {
        google: details.providers.find((p) => p.providerId === GOOGLE) ?? null,
        createdAt: details.createdAt,
        primary: { email: owner.email, verified: owner.emailVerified },
        backup: emails?.backupEmail
          ? { email: emails.backupEmail, verified: emails.backupVerifiedAt !== null }
          : null,
        pending: emails?.pending ?? null,
        passkeys: passkeys
          .map(({ id, name, device, createdAt, lastUsedAt }) => ({
            id,
            name,
            device,
            createdAt,
            lastUsedAt,
          }))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      };
    },

    /**
     * Sends a 6-digit code to an address the person wants to prove: a new primary or backup
     * e-mail, or a WhatsApp number (the profile must exist; it is where the number is kept).
     * The returned `email` is that address.
     */
    async requestCode(
      owner: AccountOwner | null,
      input: unknown,
    ): Promise<
      Result<
        "invalid" | "same" | "whatsapp_same" | "limit" | "profile" | "failed",
        { email: string }
      >
    > {
      const me = allowed(owner, false);
      if (typeof me === "string") return { ok: false, error: me };
      const parsed = CodeRequest.safeParse(input);
      if (!parsed.success) return { ok: false, error: "invalid" };
      if (parsed.data.kind === "primary" && !recent(me)) {
        return { ok: false, error: "reauthenticate" };
      }
      if (parsed.data.kind === "whatsapp") {
        return requestWhatsappCode(me, parsed.data.number);
      }
      const { kind, email } = parsed.data;
      if (email === me.email?.toLowerCase() && (kind === "backup" || me.emailVerified)) {
        return { ok: false, error: "same" };
      }
      if (!(await deps.withinLimit(email))) return { ok: false, error: "limit" };
      const code = String(deps.randomInt(1_000_000)).padStart(6, "0");
      const expiresAt = new Date(deps.now().getTime() + EMAIL_CODE_TTL_MS);
      await deps.emails.issueCode(me.uid, {
        kind,
        email,
        codeHash: deps.hash(me.uid, code),
        expiresAt,
      });
      const text = `Kode verifikasi e-mail ${PUBLIC_NAME.short}: ${code}\nBerlaku 15 menit.\n\nYour ${PUBLIC_NAME.short} e-mail verification code: ${code}\nIt is valid for 15 minutes. If you did not ask for it, ignore this e-mail.`;
      await deps.send(
        {
          channel: "email",
          to: email,
          subject: `Kode verifikasi / Verification code: ${code}`,
          text,
          // the text is fixed apart from the digits: nothing to escape
          html: `<p>${text.replace(/\n/g, "<br>")}</p>`,
        },
        `email-code:${me.uid}:${expiresAt.getTime()}`,
      );
      return { ok: true, email };
    },

    /** A right code proves the address: a backup is marked verified, a primary replaces the sign-in e-mail, a WhatsApp number is saved on the profile as verified. */
    async confirmCode(
      owner: AccountOwner | null,
      input: unknown,
    ): Promise<
      Result<
        "invalid" | "wrong" | "expired" | "none" | "taken" | "whatsapp_taken" | "profile",
        { kind: EmailCodeKind }
      >
    > {
      // The code was asked for with a recent sign-in when it moves the sign-in address, so confirming needs none.
      const me = allowed(owner, false);
      if (typeof me === "string") return { ok: false, error: me };
      const parsed = CodeAnswer.safeParse(input);
      if (!parsed.success) return { ok: false, error: "invalid" };
      const checked = await deps.emails.checkCode(
        me.uid,
        deps.hash(me.uid, parsed.data.code),
        deps.now(),
      );
      if (!checked.ok) return { ok: false, error: checked.reason };
      if (checked.kind === "whatsapp") {
        const saved = await deps.profiles.verifyWhatsapp(me.uid, checked.email, deps.now());
        if (saved === "ok") return { ok: true, kind: "whatsapp" };
        return { ok: false, error: saved === "taken" ? "whatsapp_taken" : "profile" };
      }
      if (checked.kind === "primary") {
        try {
          await deps.admin.changeEmail(me.uid, checked.email);
        } catch (error) {
          if ((error as { code?: string }).code === "email_taken") {
            return { ok: false, error: "taken" };
          }
          throw error;
        }
      }
      deps.securityEvent({
        type: "account.email_changed",
        actorId: me.uid,
        details: { kind: checked.kind },
      });
      return { ok: true, kind: checked.kind };
    },

    async disconnectGoogle(
      owner: AccountOwner | null,
    ): Promise<Result<"not_linked" | "last_method">> {
      const me = allowed(owner);
      if (typeof me === "string") return { ok: false, error: me };
      const [details, passkeys] = await Promise.all([
        deps.admin.details(me.uid),
        deps.passkeys.listByUser(me.uid),
      ]);
      if (!details.providers.some((p) => p.providerId === GOOGLE)) {
        return { ok: false, error: "not_linked" };
      }
      const others =
        details.providers.filter((p) => p.providerId !== GOOGLE).length + passkeys.length;
      if (others === 0) return { ok: false, error: "last_method" };
      await deps.admin.unlinkProvider(me.uid, GOOGLE);
      deps.securityEvent({ type: "account.google_disconnected", actorId: me.uid });
      return { ok: true };
    },

    /**
     * Deletes the account: personal data (profile, proof files, signature, passkeys, backup
     * address) and the sign-in account. Registrations, letters, certificates and audit entries
     * stay as records; the users row is kept without name or e-mail. Safe to retry.
     */
    async close(owner: AccountOwner | null, input: unknown): Promise<Result<"confirm" | "roles">> {
      const me = allowed(owner);
      if (typeof me === "string") return { ok: false, error: me };
      const parsed = CloseInput.safeParse(input);
      if (parsed.data?.confirm !== CLOSE_CONFIRMATION) return { ok: false, error: "confirm" };
      const now = deps.now();
      if ((await deps.users.closeAccount(me.uid, now)) === "roles") {
        return { ok: false, error: "roles" };
      }
      const [files, signature, passkeys] = await Promise.all([
        deps.profiles.remove(me.uid, now),
        deps.signatures.remove(me.uid),
        deps.passkeys.listByUser(me.uid),
      ]);
      await Promise.all([
        ...passkeys.map((p) => deps.passkeys.remove(p.id, me.uid)),
        ...[...files, ...(signature ? [signature] : [])].map((path) => deps.storage.remove(path)),
        deps.emails.remove(me.uid),
      ]);
      await deps.admin.deleteUser(me.uid);
      deps.securityEvent({ type: "account.closed", actorId: me.uid });
      return { ok: true };
    },
  };
}
