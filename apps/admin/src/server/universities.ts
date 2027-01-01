import "server-only";
import { z } from "zod";
import type { Snapshot } from "@website/audit";
import type { SqlUniversityStore } from "@website/db/sql";
import { UniversityProposalSchema, type University } from "@website/domain/members";
import { safeId, safeText } from "@website/security/validation";
import { createGuardedAction, type AuditBuilder } from "./guarded-action";

export interface UniversityDeps {
  readonly universities: Pick<SqlUniversityStore, "review" | "add" | "update" | "remove">;
  readonly now: () => Date;
}

const ReviewInput = z
  .object({
    id: safeId,
    version: z.number().int().min(1),
    decision: z.discriminatedUnion("type", [
      z.object({ type: z.literal("approve") }).strict(),
      z.object({ type: z.literal("merge"), into: safeId }).strict(),
      z.object({ type: z.literal("reject"), note: safeText(500) }).strict(),
    ]),
  })
  .strict();

const { name, city } = UniversityProposalSchema.shape;
const EditInput = z.object({ id: safeId, version: z.number().int().min(1), name, city }).strict();
const RemoveInput = EditInput.pick({ id: true, version: true });

export function createUniversityActions(deps: UniversityDeps) {
  const changed =
    (audit: AuditBuilder, action: "UPDATE" | "DELETE") =>
    (before: Snapshot, after: Snapshot, current: University, next: University) =>
      audit({
        module: "universities",
        action,
        resourceType: "university",
        resourceId: next.id,
        title: current.name,
        before,
        after,
        versionBefore: current.version,
        versionAfter: next.version,
        revertible: false,
      });
  const review = createGuardedAction({
    permission: "universities.edit",
    input: ReviewInput,
    handler: async ({ id, version, decision }, principal, audit) => {
      const saved = await deps.universities.review(
        id,
        version,
        decision,
        principal.userId,
        changed(audit, "UPDATE"),
        deps.now(),
      );
      return { version: saved.version };
    },
  });
  const add = createGuardedAction({
    permission: "universities.edit",
    input: UniversityProposalSchema,
    handler: async (proposal, principal, audit) => {
      const saved = await deps.universities.add(
        principal.userId,
        proposal,
        (after, next) =>
          audit({
            module: "universities",
            action: "CREATE",
            resourceType: "university",
            resourceId: next.id,
            title: next.name,
            before: null,
            after,
            versionBefore: null,
            versionAfter: next.version,
            revertible: false,
          }),
        deps.now(),
      );
      return { id: saved.id };
    },
  });
  const update = createGuardedAction({
    permission: "universities.edit",
    input: EditInput,
    handler: async ({ id, version, ...fields }, _principal, audit) => {
      const saved = await deps.universities.update(
        id,
        version,
        fields,
        changed(audit, "UPDATE"),
        deps.now(),
      );
      return { version: saved.version };
    },
  });
  const remove = createGuardedAction({
    permission: "universities.edit",
    input: RemoveInput,
    handler: async ({ id, version }, principal, audit) => {
      await deps.universities.remove(
        id,
        version,
        principal.userId,
        changed(audit, "DELETE"),
        deps.now(),
      );
      return { id };
    },
  });
  return { review, add, update, remove };
}
