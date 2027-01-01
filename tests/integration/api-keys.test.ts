import { describe, expect, it } from "vitest";
import { keyEnvironmentFor, verifyApiKey } from "@website/apikeys";
import { createSqlApiKeyStore } from "@website/db/sql";
import { normalizePermissions, type Principal } from "@website/permissions";
import { createApiKeyActions } from "../../apps/admin/src/server/api-keys";
import { fakeDb } from "../support/fake-db";

type Db = Parameters<typeof createSqlApiKeyStore>[0];
const pepper = "api-keys-test-pepper-0123456789abcdef0123";
const now = new Date("2026-12-03T00:00:00Z");

const staff = (permissions: string[]): Principal => ({
  kind: "user",
  userId: "u1",
  active: true,
  assignments: [
    {
      roleId: "r",
      scope: { type: "global" },
      permissions: new Set(normalizePermissions(permissions)),
    },
  ],
});
const context = (authTime: number | null) => () =>
  Promise.resolve({ actorEmail: "staff@example.org", requestId: "req-123456", authTime });
const recent = context(Math.floor(Date.now() / 1000));
const as = (principal: Principal, ctx = recent) => [() => Promise.resolve(principal), ctx] as const;
const editor = staff(["apikeys.edit"]);

function setup(keyPepper: string | undefined = pepper) {
  const fake = fakeDb();
  const keys = createSqlApiKeyStore(fake.db as unknown as Db);
  const actions = createApiKeyActions({
    keys,
    pepper: keyPepper,
    environment: "live",
    now: () => now,
  });
  return { fake, keys, actions };
}

const input = {
  clientId: "PPI Jepang website",
  scopes: ["events.read"],
  expiresOn: null,
  rateLimitPerMinute: null,
};

describe("api key environment", () => {
  it("is live only in production", () => {
    expect(keyEnvironmentFor("production")).toBe("live");
    expect(keyEnvironmentFor("staging")).toBe("test");
    expect(keyEnvironmentFor("development")).toBe("test");
  });
});

describe("admin API keys", () => {
  it("issues a key the gateway accepts, stores only its hash and audits without secrets", async () => {
    const { fake, keys, actions } = setup();
    const result = await actions.create(...as(editor))({
      ...input,
      expiresOn: "2027-06-30",
      rateLimitPerMinute: 30,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { keyId, plaintext } = result.data;
    expect(plaintext).toMatch(/^pk_live_/);

    const verified = await verifyApiKey({
      raw: plaintext,
      store: keys,
      pepper,
      expectedEnvironment: "live",
      now,
    });
    expect(verified).toMatchObject({
      ok: true,
      key: {
        keyId,
        clientId: "PPI Jepang website",
        scopes: ["events.read"],
        rateLimitPerMinute: 30,
        expiresAt: new Date("2027-06-30T00:00:00Z"),
      },
    });

    const stored = JSON.stringify([...fake.docs.entries()]);
    // the secret itself may contain "_"
    expect(stored).not.toContain(plaintext.slice(`pk_live_${keyId}_`.length));
    const audit = [...fake.docs.entries()].filter(([path]) => path.startsWith("auditLogs/"));
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain("secretHash");

    const [row] = await keys.list();
    expect(row).toMatchObject({ keyId, clientId: "PPI Jepang website", createdBy: "u1" });
    expect(row).not.toHaveProperty("secretHash");
  });

  it("revokes a key once; the gateway then refuses it", async () => {
    const { keys, actions } = setup();
    const created = await actions.create(...as(editor))(input);
    if (!created.ok) throw new Error("create failed");
    const { keyId, plaintext } = created.data;

    expect(await actions.revoke(...as(editor))({ keyId })).toEqual({ ok: true, data: { keyId } });
    expect(
      await verifyApiKey({ raw: plaintext, store: keys, pepper, expectedEnvironment: "live", now }),
    ).toEqual({ ok: false, reason: "revoked" });
    expect(await actions.revoke(...as(editor))({ keyId })).toMatchObject({
      ok: false,
      error: "refused",
    });
    expect(await actions.revoke(...as(editor))({ keyId: "nokey" })).toMatchObject({
      ok: false,
      error: "refused",
    });
  });

  it("needs apikeys.edit and a recent sign-in", async () => {
    const { actions } = setup();
    expect(await actions.create(...as(staff(["apikeys.read"])))(input)).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await actions.create(...as(editor, context(null)))(input)).toMatchObject({
      ok: false,
      error: "reauthenticate",
    });
    expect(await actions.revoke(...as(editor, context(null)))({ keyId: "abc" })).toMatchObject({
      ok: false,
      error: "reauthenticate",
    });
  });

  it("refuses without a pepper, with a past expiry, or with an unknown scope", async () => {
    expect(await setup("").actions.create(...as(editor))(input)).toMatchObject({
      ok: false,
      error: "refused",
    });
    const { actions } = setup();
    expect(
      await actions.create(...as(editor))({ ...input, expiresOn: "2026-12-03" }),
    ).toMatchObject({ ok: false, error: "refused" });
    expect(
      await actions.create(...as(editor))({ ...input, scopes: ["registrations.write"] }),
    ).toMatchObject({ ok: false, error: "invalid_input" });
  });

  it("finds nothing for malformed or unknown key ids", async () => {
    const { keys } = setup();
    expect(await keys.findByKeyId("../x")).toBeNull();
    expect(await keys.findByKeyId("unknown")).toBeNull();
  });
});
