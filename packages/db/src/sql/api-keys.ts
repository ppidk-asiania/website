import type { ApiKeyRecord } from "@website/apikeys";
import type { AuditEvent } from "@website/audit";
import { RuleViolationError } from "@website/domain/shared";
import { safeId } from "@website/security/validation";
import { createSqlAuditWriter } from "./audit";
import { toDate } from "./slugged";
import type { Database } from "./store";

/** What the admin list shows: never the secret hash. */
export type ApiKeyRow = Omit<ApiKeyRecord, "secretHash"> & {
  readonly createdAt: Date;
  readonly createdBy: string;
};

const toPublic = (keyId: string, data: Record<string, unknown>) => ({
  keyId,
  clientId: data["clientId"] as string,
  environment: data["environment"] as ApiKeyRecord["environment"],
  scopes: data["scopes"] as ApiKeyRecord["scopes"],
  expiresAt: toDate(data["expiresAt"]),
  revokedAt: toDate(data["revokedAt"]),
  rateLimitPerMinute: data["rateLimitPerMinute"] as number | null,
});

export function createSqlApiKeyStore(db: Database) {
  const keys = db.collection("apiKeys");
  const audit = createSqlAuditWriter(db);
  return {
    /** The gateway's lookup (an `ApiKeyStore`). */
    async findByKeyId(keyId: string): Promise<ApiKeyRecord | null> {
      if (!safeId.safeParse(keyId).success) return null;
      const snap = await keys.doc(keyId).get();
      if (!snap.exists) return null;
      return { ...toPublic(keyId, snap.data()!), secretHash: snap.get("secretHash") as string };
    },

    async list(): Promise<ApiKeyRow[]> {
      const snapshot = await keys.orderBy("createdAt", "desc").limit(500).get();
      return snapshot.docs.map((doc) => ({
        ...toPublic(doc.id, doc.data()),
        createdAt: toDate(doc.get("createdAt")) as Date,
        createdBy: doc.get("createdBy") as string,
      }));
    },

    create(record: ApiKeyRecord, createdBy: string, now: Date, event: AuditEvent): Promise<void> {
      return db.runTransaction(async (tx) => {
        const log = await audit.begin(tx);
        tx.create(keys.doc(safeId.parse(record.keyId)), { ...record, createdAt: now, createdBy });
        log.append(event);
      });
    },

    revoke(keyId: string, now: Date, event: AuditEvent): Promise<void> {
      return db.runTransaction(async (tx) => {
        const ref = keys.doc(safeId.parse(keyId));
        const snap = await tx.get(ref);
        if (!snap.exists || snap.get("revokedAt")) {
          throw new RuleViolationError("This key does not exist or is already revoked.");
        }
        const log = await audit.begin(tx);
        tx.update(ref, { revokedAt: now });
        log.append(event);
      });
    },
  };
}

export type SqlApiKeyStore = ReturnType<typeof createSqlApiKeyStore>;
