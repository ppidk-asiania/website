import "server-only";
import { z } from "zod";
import type { SqlAccountStore, SqlOrgUnitStore } from "@website/db/sql";
import {
  normalizeOrgUnit,
  OrgUnitInputSchema,
  type OrgUnit,
  type UnitMember,
} from "@website/domain/organizations";
import { RuleViolationError } from "@website/domain/shared";
import { safeId } from "@website/security/validation";
import { createGuardedAction, type AuditBuilder } from "./guarded-action";

export interface OrgUnitDeps {
  readonly units: Pick<SqlOrgUnitStore, "save" | "move" | "remove">;
  readonly accounts: Pick<SqlAccountStore, "get" | "findByEmail">;
  readonly now: () => Date;
}

const SaveInput = OrgUnitInputSchema.extend({
  id: safeId.optional(),
  version: z.number().int().min(1).nullable(),
}).strict();
const MoveInput = z
  .object({ id: safeId, version: z.number().int().min(1), parentId: safeId.nullable() })
  .strict();

const unitAudit =
  (audit: AuditBuilder, deleting = false) =>
  (
    before: Parameters<AuditBuilder>[0]["before"],
    after: Parameters<AuditBuilder>[0]["after"],
    current: OrgUnit | null,
    next: OrgUnit,
  ) =>
    audit({
      module: "structure",
      action: deleting ? "DELETE" : current ? "UPDATE" : "CREATE",
      resourceType: "orgUnit",
      resourceId: next.id,
      title: next.name,
      before,
      after,
      versionBefore: current?.version ?? null,
      versionAfter: next.version,
      revertible: deleting,
    });

export function createOrgUnitActions(deps: OrgUnitDeps) {
  /** A person linked to an account is that account's name and PPI Country, whatever the form sent. */
  const fromAccount = async (member: UnitMember): Promise<UnitMember> => {
    if (member.userId === null) return member;
    const account = await deps.accounts.get(member.userId);
    if (!account) throw new RuleViolationError("The linked account no longer exists.");
    return {
      ...member,
      name: account.name || account.email || member.name,
      chapterId: account.chapterId,
    };
  };

  const lookup = createGuardedAction({
    permission: "structure.edit",
    input: z.object({ email: z.string().trim().toLowerCase().max(254) }).strict(),
    handler: async ({ email }) => {
      const account = await deps.accounts.findByEmail(email);
      if (!account) throw new RuleViolationError("No account has this e-mail.");
      return {
        userId: account.uid,
        name: account.name || account.email || "",
        chapterId: account.chapterId,
      };
    },
  });

  const save = createGuardedAction({
    permission: "structure.edit",
    input: SaveInput,
    handler: async ({ id, version, ...input }, _principal, audit) => {
      const linked = {
        ...input,
        members: await Promise.all(input.members.map(fromAccount)),
        divisions: await Promise.all(
          input.divisions.map(async (d) => ({
            ...d,
            members: await Promise.all(d.members.map(fromAccount)),
          })),
        ),
      };
      const saved = await deps.units.save(
        id ?? null,
        version,
        normalizeOrgUnit(linked),
        unitAudit(audit),
        deps.now(),
      );
      return { id: saved.id, version: saved.version };
    },
  });

  const move = createGuardedAction({
    permission: "structure.edit",
    input: MoveInput,
    handler: async ({ id, version, parentId }, _principal, audit) => {
      const saved = await deps.units.move(id, version, parentId, unitAudit(audit), deps.now());
      return { version: saved.version };
    },
  });

  const remove = createGuardedAction({
    permission: "structure.edit",
    input: z.object({ id: safeId, version: z.number().int().min(1) }).strict(),
    handler: async ({ id, version }, _principal, audit) => {
      const saved = await deps.units.remove(id, version, unitAudit(audit, true), deps.now());
      return { version: saved.version };
    },
  });

  return { save, move, remove, lookup };
}
