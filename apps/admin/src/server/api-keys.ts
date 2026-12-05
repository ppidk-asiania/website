import "server-only";
import { z } from "zod";
import { API_SCOPES, generateApiKey, type KeyEnvironment } from "@website/apikeys";
import type { SqlApiKeyStore } from "@website/db/sql";
import { RuleViolationError } from "@website/domain/shared";
import { safeId, safeText } from "@website/security/validation";
import { createGuardedAction } from "./guarded-action";

export interface ApiKeyDeps {
  readonly keys: Pick<SqlApiKeyStore, "create" | "revoke">;
  /** API_KEY_PEPPER, the same as the gateway's; undefined = keys cannot be issued. */
  readonly pepper: string | undefined;
  readonly environment: KeyEnvironment;
  readonly now: () => Date;
}

const CreateInput = z
  .object({
    clientId: safeText(100),
    scopes: z.array(z.enum(API_SCOPES)).min(1).max(API_SCOPES.length),
    /** The key stops working at 00:00 UTC of this day. */
    expiresOn: z.iso.date().nullable(),
    /** null = the gateway default (GATEWAY_RATE_LIMIT_PER_MINUTE). */
    rateLimitPerMinute: z.number().int().min(1).max(600).nullable(),
  })
  .strict();

export function createApiKeyActions(deps: ApiKeyDeps) {
  const create = createGuardedAction({
    permission: "apikeys.edit",
    recentSignIn: true,
    input: CreateInput,
    handler: async (input, principal, audit) => {
      if (!deps.pepper) throw new RuleViolationError("API_KEY_PEPPER is not set on this server.");
      const now = deps.now();
      const expiresAt = input.expiresOn ? new Date(`${input.expiresOn}T00:00:00Z`) : null;
      if (expiresAt && expiresAt <= now) {
        throw new RuleViolationError("Choose an expiry date in the future.");
      }
      const key = generateApiKey(deps.environment, deps.pepper);
      const record = {
        keyId: key.keyId,
        clientId: input.clientId,
        environment: deps.environment,
        scopes: [...new Set(input.scopes)],
        expiresAt,
        revokedAt: null,
        rateLimitPerMinute: input.rateLimitPerMinute,
      };
      await deps.keys.create(
        { ...record, secretHash: key.secretHash },
        principal.userId,
        now,
        audit({
          module: "apikeys",
          action: "CREATE",
          resourceType: "apiKey",
          resourceId: key.keyId,
          title: input.clientId,
          before: null,
          after: { ...record, expiresAt: expiresAt?.toISOString() ?? null },
          versionBefore: null,
          versionAfter: null,
          revertible: false,
        }),
      );
      // The only time the full key exists outside the client: it is shown once and never stored.
      return { keyId: key.keyId, plaintext: key.plaintext };
    },
  });

  const revoke = createGuardedAction({
    permission: "apikeys.edit",
    recentSignIn: true,
    input: z.object({ keyId: safeId }).strict(),
    handler: async ({ keyId }, _principal, audit) => {
      const now = deps.now();
      await deps.keys.revoke(
        keyId,
        now,
        audit({
          module: "apikeys",
          action: "UPDATE",
          resourceType: "apiKey",
          resourceId: keyId,
          title: keyId,
          before: { revokedAt: null },
          after: { revokedAt: now.toISOString() },
          versionBefore: null,
          versionAfter: null,
          revertible: false,
        }),
      );
      return { keyId };
    },
  });

  return { create, revoke };
}
