import "server-only";
import type { SqlDonationWebStore } from "@website/db/sql";
import { DonationInputSchema } from "@website/domain/organizations";
import { detectProofType, MAX_PROOF_BYTES } from "@website/domain/members";
import type { Message } from "@website/domain/messaging";
import { RuleViolationError, toMinor } from "@website/domain/shared";
import { jsonError } from "@website/security";
import { readFormLimited } from "./form-body";

export interface DonationUploadDeps {
  readonly donations: Pick<SqlDonationWebStore, "channel" | "submit">;
  readonly storage: {
    save(
      path: string,
      bytes: Uint8Array,
      options: { visibility: "private"; contentType: "application/octet-stream" },
    ): Promise<unknown>;
    remove(path: string): Promise<void>;
  };
  readonly send: (message: Message, key: string) => Promise<unknown>;
  readonly now: () => Date;
  readonly uuid: () => string;
}

const noStore = { "Cache-Control": "private, no-store" };
type Refusal = "no_channel" | "invalid" | "amount" | "too_large" | "not_file";
const refused = (error: Refusal, status = 400) =>
  Response.json({ ok: false, error }, { status, headers: noStore });

/**
 * A donation sent with its proof (DEC-26): one form with the fields and the file, so the amount and the
 * message never end up in the address. The donation waits as `pending` until a treasurer checks it.
 */
export function createDonationUpload(deps: DonationUploadDeps) {
  return async (
    owner: {
      readonly uid: string;
      readonly email: string | null;
      readonly name?: string | null;
    } | null,
    request: Request,
  ): Promise<Response> => {
    if (!owner) return jsonError("unauthenticated");
    const form = await readFormLimited(request, MAX_PROOF_BYTES);
    if (form === "too_large") return refused("too_large", 413);
    if (form === "invalid") return refused("invalid");
    const text = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value : "";
    };
    const channelId = text("channel");
    const channel = await deps.donations.channel(channelId).catch(() => null);
    if (!channel) return refused("no_channel", 404);
    const amountMinor = toMinor(text("amount"), channel.currency);
    if (amountMinor === null) return refused("amount");
    const parsed = DonationInputSchema.safeParse({
      channelId,
      amountMinor,
      message: text("message"),
      showName: text("name") === "1",
    });
    const proof = form.get("proof");
    if (!parsed.success || !(proof instanceof File)) return refused("invalid");
    if (proof.size > MAX_PROOF_BYTES) return refused("too_large", 413);
    const bytes = new Uint8Array(await proof.arrayBuffer());
    const type = detectProofType(bytes);
    if (!type) return refused("not_file");
    const id = deps.uuid();
    const path = `donations/proofs/${id}.${type === "jpeg" ? "jpg" : type}`;
    await deps.storage.save(path, bytes, {
      visibility: "private",
      contentType: "application/octet-stream", // served by the file extension
    });
    try {
      await deps.donations.submit(
        id,
        owner.uid,
        parsed.data,
        owner.name?.trim() || null,
        { path, type },
        deps.now(),
      );
    } catch (error) {
      await deps.storage.remove(path);
      if (error instanceof RuleViolationError) return refused("no_channel", 404);
      throw error;
    }
    if (owner.email) {
      await deps.send(
        {
          channel: "email",
          to: owner.email,
          subject: "Dukungan diterima / Support received",
          text: "Terima kasih. Dukunganmu menunggu pemeriksaan; kami akan memberi kabar.\n\nThank you. Your support is waiting to be checked; we will let you know.",
          html: "<p>Terima kasih. Dukunganmu menunggu pemeriksaan; kami akan memberi kabar.</p><p>Thank you. Your support is waiting to be checked; we will let you know.</p>",
        },
        `donation:${id}:received`,
      );
    }
    return Response.json({ ok: true }, { status: 201, headers: noStore });
  };
}
