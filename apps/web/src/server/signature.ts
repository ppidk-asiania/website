import "server-only";
import type { SqlSignatureStore } from "@website/db/sql";
import {
  MAX_SIGNATURE_BYTES,
  SignatureSettingsSchema,
  signaturePath,
  type SignatureSettings,
} from "@website/domain/documents";
import { detectImageType } from "@website/domain/shared";
import type { SecurityEvent } from "@website/observability";
import { decryptField, encryptField, jsonError, readBodyLimited } from "@website/security";

export interface SignatureDeps {
  readonly store: Pick<SqlSignatureStore, "get" | "replace" | "configure" | "remove">;
  readonly storage: {
    save(
      path: string,
      bytes: Uint8Array,
      options: { visibility: "private"; contentType: "application/octet-stream" },
    ): Promise<unknown>;
    read(path: string): Promise<Uint8Array | null>;
    remove(path: string): Promise<void>;
  };
  readonly key: () => string | null;
  readonly now: () => Date;
  readonly uuid: () => string;
  readonly securityEvent: (event: SecurityEvent) => void;
}

export type SignatureOwner = { readonly uid: string } | null;

const noStore = { "Cache-Control": "private, no-store" };
type Refusal = "off" | "settings" | "too_large" | "not_image";
const refused = (error: Refusal, status = 400) =>
  Response.json({ ok: false, error }, { status, headers: noStore });

export function createOwnSignature(deps: SignatureDeps) {
  const changed = (uid: string) =>
    deps.securityEvent({ type: "account.signature_changed", actorId: uid });

  async function settings(
    owner: SignatureOwner,
  ): Promise<(SignatureSettings & { version: number }) | null> {
    if (!owner) return null;
    const stored = await deps.store.get(owner.uid);
    return (
      stored && {
        widthMm: stored.widthMm,
        rotation: stored.rotation,
        version: stored.updatedAt.getTime(),
      }
    );
  }

  async function upload(owner: SignatureOwner, request: Request): Promise<Response> {
    if (!owner) return jsonError("unauthenticated");
    const key = deps.key();
    if (!key) return refused("off", 503);
    const query = new URL(request.url).searchParams;
    const parsed = SignatureSettingsSchema.safeParse({
      widthMm: Number(query.get("widthMm") ?? 40),
      rotation: Number(query.get("rotation") ?? 0),
    });
    if (!parsed.success) return refused("settings");
    const bytes = await readBodyLimited(request, MAX_SIGNATURE_BYTES);
    if (bytes === null) return refused("too_large", 413);
    const type = detectImageType(bytes);
    if (type !== "image/png" && type !== "image/jpeg") return refused("not_image");
    const path = signaturePath(owner.uid, deps.uuid());
    await deps.storage.save(path, new TextEncoder().encode(encryptField(bytes, key)), {
      visibility: "private",
      contentType: "application/octet-stream",
    });
    const previous = await deps.store.replace(
      owner.uid,
      { path, type: type === "image/png" ? "png" : "jpeg", ...parsed.data },
      deps.now(),
    );
    if (previous && previous !== path) await deps.storage.remove(previous);
    changed(owner.uid);
    return Response.json({ ok: true }, { status: 201, headers: noStore });
  }

  async function view(owner: SignatureOwner): Promise<Response> {
    if (!owner) return jsonError("unauthenticated");
    const key = deps.key();
    const stored = await deps.store.get(owner.uid);
    const file = stored && key ? await deps.storage.read(stored.path) : null;
    if (!stored || !key || !file) return new Response(null, { status: 404, headers: noStore });
    return new Response(new Uint8Array(decryptField(new TextDecoder().decode(file), key)), {
      headers: {
        ...noStore,
        "Content-Type": stored.type === "png" ? "image/png" : "image/jpeg",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  async function configure(owner: SignatureOwner, raw: unknown) {
    if (!owner) return { ok: false as const, error: "signin" as const };
    const parsed = SignatureSettingsSchema.safeParse(raw);
    if (!parsed.success) return { ok: false as const, error: "invalid" as const };
    const done = await deps.store.configure(owner.uid, parsed.data, deps.now());
    return done ? { ok: true as const } : { ok: false as const, error: "none" as const };
  }

  async function remove(owner: SignatureOwner) {
    if (!owner) return { ok: false as const, error: "signin" as const };
    const path = await deps.store.remove(owner.uid);
    if (path) {
      await deps.storage.remove(path);
      changed(owner.uid);
    }
    return { ok: true as const };
  }

  return { settings, upload, view, configure, remove };
}
