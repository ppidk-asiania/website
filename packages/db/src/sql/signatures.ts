import type { Database } from "./store";
import { safeId } from "@website/security/validation";

/** The personal-signature feature is gone; this only clears a closed account's leftover record. */
export function createSqlSignatureStore(db: Database) {
  const docs = db.collection("userSignatures");
  return {
    remove(uid: string): Promise<string | null> {
      const ref = docs.doc(safeId.parse(uid));
      return db.runTransaction(async (tx) => {
        const current = await tx.get(ref);
        if (!current.exists) return null;
        tx.delete(ref);
        return current.get("path") as string;
      });
    },
  };
}
