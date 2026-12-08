import type { Database, Transaction } from "./store";
import type { AuditEvent, Snapshot } from "@website/audit";
import {
  assertNoCycle,
  inTreeOrder,
  movedPath,
  ORG_UNIT_MOVE_LIMIT,
  placeOrgUnit,
  type OrgUnit,
  type OrgUnitInput,
  type OrgUnitType,
  CORE_UNIT_TYPES,
  type PeriodStatus,
  type PublicOrgUnit,
  type PublicUnitMember,
  type PublicUnitPage,
  type UnitDivision,
  type UnitMember,
  type UnitRoleMap,
} from "@website/domain/organizations";
import { ConcurrencyConflictError, RuleViolationError } from "@website/domain/shared";
import { slugify } from "@website/domain/content";
import { safeId } from "@website/security/validation";
import { createSqlAuditWriter } from "./audit";
import { createSluggedStore, toDate } from "./slugged";

export type OrgUnitFields = Omit<OrgUnit, "id" | "version" | "createdAt" | "updatedAt">;

function toOrgUnit(id: string, data: Record<string, unknown>): OrgUnit {
  return {
    id,
    periodId: data["periodId"] as string,
    parentId: data["parentId"] as string | null,
    path: data["path"] as string[],
    name: data["name"] as string,
    code: data["code"] as string,
    type: data["type"] as OrgUnitType,
    description: data["description"] as string,
    sort: data["sort"] as number,
    active: data["active"] as boolean,
    members: (data["members"] as UnitMember[] | undefined) ?? [],
    divisions: (data["divisions"] as UnitDivision[] | undefined) ?? [],
    roleMap: (data["roleMap"] as UnitRoleMap | undefined) ?? {},
    version: data["version"] as number,
    createdAt: toDate(data["createdAt"]) as Date,
    updatedAt: toDate(data["updatedAt"]) as Date,
    deletedAt: toDate(data["deletedAt"]),
  };
}

export function orgUnitSnapshot(u: OrgUnitFields): Snapshot {
  return {
    periodId: u.periodId,
    parentId: u.parentId,
    path: [...u.path],
    name: u.name,
    code: u.code,
    type: u.type,
    description: u.description,
    sort: u.sort,
    active: u.active,
    members: u.members.map(copyMember),
    divisions: u.divisions.map((d) => ({ name: d.name, members: d.members.map(copyMember) })),
    roleMap: Object.fromEntries(
      Object.entries(u.roleMap ?? {}).map(([seat, role]) => [seat, { ...role }]),
    ),
  };
}

const copyMember = (m: UnitMember) => ({ ...m, photo: m.photo ? { ...m.photo } : null });

export type OrgUnitAudit = (
  before: Snapshot | null,
  after: Snapshot | null,
  current: OrgUnit | null,
  next: OrgUnit,
) => AuditEvent;

export function createSqlOrgUnitStore(db: Database) {
  const store = createSluggedStore<OrgUnit>(db, {
    collection: "orgUnits",
    slug: {
      collection: "orgUnitCodes",
      key: (u) => `${u.periodId}_${u.code}`,
      taken: "This code is already used by another unit of this period.",
    },
    fromDoc: toOrgUnit,
    snapshot: orgUnitSnapshot,
    fixed: () => ({}),
  });
  const periods = db.collection("periods");
  const appointments = db.collection("appointments");
  const auditLog = createSqlAuditWriter(db);

  const periodIn = async (tx: Transaction, id: string) => {
    const snapshot = await tx.get(periods.doc(safeId.parse(id)));
    return snapshot.exists && !snapshot.get("deletedAt")
      ? { status: snapshot.get("status") as PeriodStatus }
      : null;
  };
  const unitIn = async (tx: Transaction, id: string | null) => {
    if (id === null) return null;
    const snapshot = await tx.get(store.docs.doc(safeId.parse(id)));
    return snapshot.exists ? store.read(id, snapshot.data()) : null;
  };

  return {
    get: store.get,

    async listForPeriod(periodId: string): Promise<OrgUnit[]> {
      const snapshot = await store.docs.where("periodId", "==", safeId.parse(periodId)).get();
      return inTreeOrder(
        snapshot.docs.map((doc) => store.read(doc.id, doc.data())).filter((u) => !u.deletedAt),
      );
    },

    async descendants(id: string): Promise<OrgUnit[]> {
      const snapshot = await store.docs.where("path", "array-contains", safeId.parse(id)).get();
      return snapshot.docs.map((doc) => store.read(doc.id, doc.data()));
    },

    save(
      id: string | null,
      expectedVersion: number | null,
      input: OrgUnitInput,
      audit: OrgUnitAudit,
      now: Date,
    ): Promise<OrgUnit> {
      return store.write(
        id,
        expectedVersion,
        async (current, tx) => {
          if (
            current &&
            (current.periodId !== input.periodId || current.parentId !== input.parentId)
          ) {
            throw new RuleViolationError("Use Move to put the unit under another unit.");
          }
          const [period, parent] = await Promise.all([
            periodIn(tx, input.periodId),
            unitIn(tx, input.parentId),
          ]);
          const path = placeOrgUnit(input.periodId, period, input.parentId, parent);
          return { ...input, roleMap: current?.roleMap ?? {}, path, deletedAt: null };
        },
        audit,
        now,
      );
    },

    /** Changing the map never rewrites existing assignments; it applies to the next appointment. */
    saveRoleMap(
      id: string,
      expectedVersion: number,
      roleMap: UnitRoleMap,
      audit: OrgUnitAudit,
      now: Date,
    ): Promise<OrgUnit> {
      return store.write(
        id,
        expectedVersion,
        async (current, tx) => {
          const unit = current as OrgUnit;
          placeOrgUnit(unit.periodId, await periodIn(tx, unit.periodId), null, null);
          return { ...unit, roleMap };
        },
        audit,
        now,
      );
    },

    remove(id: string, expectedVersion: number, audit: OrgUnitAudit, now: Date): Promise<OrgUnit> {
      return store.write(
        id,
        expectedVersion,
        async (current, tx) => {
          const unit = current as OrgUnit;
          const [period, below, appointed] = await Promise.all([
            periodIn(tx, unit.periodId),
            tx.get(store.docs.where("path", "array-contains", unit.id)),
            tx.get(appointments.where("orgUnitId", "==", unit.id).where("status", "==", "active")),
          ]);
          placeOrgUnit(unit.periodId, period, null, null);
          if (below.docs.some((doc) => !doc.get("deletedAt"))) {
            throw new RuleViolationError("Delete or move the units below this unit first.");
          }
          if (!appointed.empty) {
            throw new RuleViolationError("End the active appointments in this unit first.");
          }
          return { ...unit, deletedAt: now };
        },
        audit,
        now,
      );
    },

    move(
      id: string,
      expectedVersion: number,
      parentId: string | null,
      audit: OrgUnitAudit,
      now: Date,
    ): Promise<OrgUnit> {
      const ref = store.docs.doc(safeId.parse(id));
      return db.runTransaction(async (tx) => {
        const current = await unitIn(tx, id);
        if (!current || current.deletedAt)
          throw new RuleViolationError("This item does not exist.");
        if (current.version !== expectedVersion) {
          throw new ConcurrencyConflictError("orgUnits version changed");
        }
        const [period, parent, subtree] = await Promise.all([
          periodIn(tx, current.periodId),
          unitIn(tx, parentId),
          tx.get(store.docs.where("path", "array-contains", id)),
        ]);
        assertNoCycle(id, parent);
        const path = placeOrgUnit(current.periodId, period, parentId, parent);
        if (subtree.size + 1 > ORG_UNIT_MOVE_LIMIT) {
          throw new RuleViolationError(`At most ${ORG_UNIT_MOVE_LIMIT} units can move at once.`);
        }
        const next: OrgUnit = {
          ...current,
          parentId,
          path,
          version: current.version + 1,
          updatedAt: now,
        };
        const log = await auditLog.begin(tx);
        tx.update(ref, { parentId, path, version: next.version, updatedAt: now });
        for (const doc of subtree.docs) {
          const below = store.read(doc.id, doc.data());
          tx.update(store.docs.doc(doc.id), {
            path: movedPath(below.path, id, path),
            updatedAt: now,
          });
        }
        log.append(audit(orgUnitSnapshot(current), orgUnitSnapshot(next), current, next));
        return next;
      });
    },
  };
}

/** The About chart: the live units of the active period (the same period the sponsors directory uses). */
export function createSqlOrgUnitReader(db: Database) {
  const activeId = async () =>
    (await db.collection("settings").doc("activePeriod").get()).get("periodId") as
      string | undefined;
  /** Drafts and deleted periods are never public. */
  const publicPeriod = async (id: string) => {
    const period = await db.collection("periods").doc(id).get();
    return period.exists && !period.get("deletedAt") && period.get("status") !== "draft"
      ? period
      : null;
  };
  /** The live units of the given period, or of the active one. */
  const live = async (selected?: string): Promise<OrgUnit[]> => {
    const periodId = selected ?? (await activeId());
    if (!periodId || (selected && !(await publicPeriod(selected)))) return [];
    const snapshot = await db.collection("orgUnits").where("periodId", "==", periodId).get();
    return inTreeOrder(
      snapshot.docs
        .map((doc) => toOrgUnit(doc.id, doc.data()))
        .filter((u) => !u.deletedAt && u.active),
    );
  };
  const person = ({ name, role, photo, chapterId }: UnitMember): PublicUnitMember => ({
    name,
    role,
    photo,
    chapterId: chapterId ?? null,
  });
  const toPage = (u: OrgUnit): PublicUnitPage => ({
    id: u.id,
    name: u.name,
    type: u.type,
    members: u.members.map(person),
    divisions: u.divisions.map((d) => ({ name: d.name, members: d.members.map(person) })),
  });

  return {
    /** The name and cabinet of the given period (default: the active one), the line under a unit page's title. */
    async activePeriod(
      selected?: string,
    ): Promise<{ id: string; name: string; cabinet: string } | null> {
      const id = selected ?? (await activeId());
      const period = id ? await publicPeriod(id) : null;
      return id && period
        ? {
            id,
            name: period.get("name") as string,
            cabinet: (period.get("cabinet") as string | undefined) ?? "",
          }
        : null;
    },

    /** The periods a visitor can look at: everything but drafts, newest name first. */
    async periods(): Promise<{ id: string; name: string }[]> {
      const snapshot = await db.collection("periods").get();
      return snapshot.docs
        .filter((d) => !d.get("deletedAt") && d.get("status") !== "draft")
        .map((d) => ({ id: d.id, name: d.get("name") as string }))
        .sort((x, y) => y.name.localeCompare(x.name));
    },

    async activeChart(): Promise<PublicOrgUnit[]> {
      return (await live()).map(({ id, parentId, name, type }) => ({ id, parentId, name, type }));
    },

    /** One live unit for its public page, found by the slug of its name; null when it is not live in that period. */
    async activeUnit(slug: string, selected?: string): Promise<PublicUnitPage | null> {
      const unit = (await live(selected)).find((u) => slugify(u.name) === slug);
      return unit ? toPage(unit) : null;
    },

    /** The six core units with their person, in the order of the board, for the one core page. */
    async activeCore(selected?: string): Promise<PublicUnitPage[]> {
      const units = (await live(selected)).filter((u) => CORE_UNIT_TYPES.some((t) => t === u.type));
      return CORE_UNIT_TYPES.flatMap((type) => units.filter((u) => u.type === type).map(toPage));
    },
  };
}

export type SqlOrgUnitStore = ReturnType<typeof createSqlOrgUnitStore>;
