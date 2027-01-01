import { randomUUID } from "node:crypto";
import type { Database, Transaction } from "./store";
import type { AuditEvent, Snapshot } from "@website/audit";
import {
  normalizeUniversityName,
  tidyUniversityName,
  type University,
  type UniversityProposal,
} from "@website/domain/members";
import { ConcurrencyConflictError, RuleViolationError } from "@website/domain/shared";
import { safeId } from "@website/security/validation";
import { createSqlAuditWriter } from "./audit";
import { toDate } from "./slugged";

function toUniversity(id: string, data: Record<string, unknown>): University {
  return {
    ...(data as Omit<University, "id" | "reviewedAt" | "createdAt" | "updatedAt" | "deletedAt">),
    id,
    reviewedAt: toDate(data["reviewedAt"]),
    createdAt: toDate(data["createdAt"]) as Date,
    updatedAt: toDate(data["updatedAt"]) as Date,
    deletedAt: toDate(data["deletedAt"]),
  };
}

const reviewSnapshot = (u: University): Snapshot => ({
  name: u.name,
  city: u.city,
  status: u.status,
  mergedInto: u.mergedInto,
  reviewNote: u.reviewNote,
});

export type UniversityDecision =
  | { readonly type: "approve" }
  | { readonly type: "merge"; readonly into: string }
  | { readonly type: "reject"; readonly note: string };

const PROFILE_LIMIT = 400;

type ChangeAudit = (
  before: Snapshot,
  after: Snapshot,
  current: University,
  next: University,
) => AuditEvent;

export function createSqlUniversityStore(db: Database) {
  const docs = db.collection("universities");
  const profiles = db.collection("memberProfiles");
  const auditLog = createSqlAuditWriter(db);
  const read = (id: string, data: unknown) => toUniversity(id, data as Record<string, unknown>);
  const byName = (a: University, b: University) => a.name.localeCompare(b.name);

  async function refuseDuplicate(
    tx: Transaction,
    countryCode: string,
    normalizedName: string,
    except: string | null,
  ): Promise<void> {
    const sameCountry = docs.where("countryCode", "==", countryCode);
    const [sameName, sameAlias] = await Promise.all([
      tx.get(sameCountry.where("normalizedName", "==", normalizedName)),
      tx.get(sameCountry.where("aliasesNormalized", "array-contains", normalizedName)),
    ]);
    const existing = [...sameName.docs, ...sameAlias.docs]
      .map((doc) => read(doc.id, doc.data()))
      .filter((u) => u.status !== "rejected" && u.id !== except)
      .sort((a, b) => Number(b.status === "approved") - Number(a.status === "approved"))[0];
    if (existing) {
      throw new RuleViolationError(
        existing.status === "approved"
          ? `This campus is already listed as "${existing.name}". Choose it from the list.`
          : "This campus was already proposed and is waiting for review.",
      );
    }
  }

  async function profilesOf(tx: Transaction, id: string) {
    const found = await tx.get(profiles.where("universityId", "==", id).limit(PROFILE_LIMIT + 1));
    if (found.size > PROFILE_LIMIT) {
      throw new RuleViolationError(`At most ${PROFILE_LIMIT} profiles can move at once.`);
    }
    return found.docs;
  }

  /** Changes a listed campus and the member profiles that point at it, in one transaction. */
  function changeListed(
    id: string,
    expectedVersion: number,
    change: (
      current: University,
      tx: Transaction,
    ) => Promise<Partial<University>> | Partial<University>,
    profilePatch: (next: University) => { universityId?: null; university?: string },
    audit: ChangeAudit,
    now: Date,
  ): Promise<University> {
    const ref = docs.doc(safeId.parse(id));
    return db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      const current = snapshot.exists ? read(id, snapshot.data()) : null;
      if (current?.status !== "approved") {
        throw new RuleViolationError("This campus is not on the list any more.");
      }
      if (current.version !== expectedVersion) {
        throw new ConcurrencyConflictError("universities version changed");
      }
      const fields = {
        ...(await change(current, tx)),
        version: current.version + 1,
        updatedAt: now,
      };
      const pointing = await profilesOf(tx, id);
      const next: University = { ...current, ...fields };
      const log = await auditLog.begin(tx);
      tx.update(ref, fields);
      for (const doc of pointing) tx.update(profiles.doc(doc.id), profilePatch(next));
      log.append(audit(reviewSnapshot(current), reviewSnapshot(next), current, next));
      return next;
    });
  }

  function insert(
    status: "pending" | "approved",
    userId: string,
    proposal: UniversityProposal,
    now: Date,
    audit: ((after: Snapshot, next: University) => AuditEvent) | null,
  ): Promise<University> {
    const name = tidyUniversityName(proposal.name);
    const normalizedName = normalizeUniversityName(name);
    const ref = docs.doc(randomUUID());
    return db.runTransaction(async (tx) => {
      await refuseDuplicate(tx, proposal.countryCode, normalizedName, null);
      const approved = status === "approved";
      const fields: Omit<University, "id"> = {
        name,
        normalizedName,
        countryCode: proposal.countryCode,
        city: proposal.city || null,
        website: null,
        aliases: [],
        aliasesNormalized: [],
        rorId: null,
        source: "manual",
        status,
        submittedBy: userId,
        mergedInto: null,
        reviewedBy: approved ? userId : null,
        reviewedAt: approved ? now : null,
        reviewNote: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      const next = { id: ref.id, ...fields };
      const log = audit ? await auditLog.begin(tx) : null;
      tx.set(ref, fields);
      if (audit) log?.append(audit(reviewSnapshot(next), next));
      return next;
    });
  }

  return {
    async get(id: string): Promise<University | null> {
      if (!safeId.safeParse(id).success) return null;
      const snapshot = await docs.doc(id).get();
      return snapshot.exists ? read(id, snapshot.data()) : null;
    },

    async listApproved(countryCode: string): Promise<University[]> {
      const snapshot = await docs
        .where("countryCode", "==", countryCode)
        .where("status", "==", "approved")
        .get();
      return snapshot.docs.map((doc) => read(doc.id, doc.data())).sort(byName);
    },

    async listOwnPending(userId: string): Promise<University[]> {
      const snapshot = await docs
        .where("submittedBy", "==", userId)
        .where("status", "==", "pending")
        .get();
      return snapshot.docs.map((doc) => read(doc.id, doc.data())).sort(byName);
    },

    async listPending(): Promise<University[]> {
      const snapshot = await docs.where("status", "==", "pending").get();
      return snapshot.docs
        .map((doc) => read(doc.id, doc.data()))
        .sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
    },

    propose(userId: string, proposal: UniversityProposal, now: Date): Promise<University> {
      return insert("pending", userId, proposal, now, null);
    },

    add(
      userId: string,
      proposal: UniversityProposal,
      audit: (after: Snapshot, next: University) => AuditEvent,
      now: Date,
    ): Promise<University> {
      return insert("approved", userId, proposal, now, audit);
    },

    /** Corrects the name or the city of a listed campus; its members' profiles get the new name. */
    update(
      id: string,
      expectedVersion: number,
      input: { readonly name: string; readonly city: string },
      audit: ChangeAudit,
      now: Date,
    ): Promise<University> {
      return changeListed(
        id,
        expectedVersion,
        async (current, tx) => {
          const normalizedName = normalizeUniversityName(input.name);
          await refuseDuplicate(tx, current.countryCode, normalizedName, id);
          return { name: input.name, normalizedName, city: input.city || null };
        },
        (next) => ({ university: next.name }),
        audit,
        now,
      );
    },

    /** Takes a campus off the list. Members keep the typed name and choose a campus again. */
    remove(
      id: string,
      expectedVersion: number,
      userId: string,
      audit: ChangeAudit,
      now: Date,
    ): Promise<University> {
      return changeListed(
        id,
        expectedVersion,
        () => ({
          status: "rejected",
          reviewedBy: userId,
          reviewedAt: now,
          reviewNote: "Removed from the list",
        }),
        () => ({ universityId: null }),
        audit,
        now,
      );
    },

    review(
      id: string,
      expectedVersion: number,
      decision: UniversityDecision,
      reviewerId: string,
      audit: ChangeAudit,
      now: Date,
    ): Promise<University> {
      const ref = docs.doc(safeId.parse(id));
      return db.runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) throw new RuleViolationError("This item does not exist.");
        const current = read(id, snapshot.data());
        if (current.version !== expectedVersion) {
          throw new ConcurrencyConflictError("universities version changed");
        }
        if (current.status !== "pending") {
          throw new RuleViolationError("This proposal was already decided.");
        }
        let target: University | null = null;
        if (decision.type === "merge") {
          const targetSnapshot = await tx.get(docs.doc(safeId.parse(decision.into)));
          target = targetSnapshot.exists ? read(decision.into, targetSnapshot.data()) : null;
          if (target?.status !== "approved" || target.countryCode !== current.countryCode) {
            throw new RuleViolationError("Merge into an approved campus of the same country.");
          }
        }
        const pointing = decision.type === "approve" ? [] : await profilesOf(tx, id);
        const next: University = {
          ...current,
          status: decision.type === "approve" ? "approved" : "rejected",
          mergedInto: target?.id ?? null,
          reviewedBy: reviewerId,
          reviewedAt: now,
          reviewNote: decision.type === "reject" ? decision.note : null,
          version: current.version + 1,
          updatedAt: now,
        };
        const log = await auditLog.begin(tx);
        tx.update(ref, {
          status: next.status,
          mergedInto: next.mergedInto,
          reviewedBy: reviewerId,
          reviewedAt: now,
          reviewNote: next.reviewNote,
          version: next.version,
          updatedAt: now,
        });
        for (const doc of pointing) {
          tx.update(
            profiles.doc(doc.id),
            target ? { universityId: target.id, university: target.name } : { universityId: null },
          );
        }
        log.append(audit(reviewSnapshot(current), reviewSnapshot(next), current, next));
        return next;
      });
    },
  };
}

export type SqlUniversityStore = ReturnType<typeof createSqlUniversityStore>;
