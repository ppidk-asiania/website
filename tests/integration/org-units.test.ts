import { beforeEach, describe, expect, it } from "vitest";
import { createSqlOrgUnitStore, createSqlPeriodStore } from "@website/db/sql";
import { orgUnitPath } from "@website/domain/organizations";
import { can, normalizePermissions, type Principal } from "@website/permissions";
import { createOrgUnitActions } from "../../apps/admin/src/server/org-units";
import { createPeriodActions } from "../../apps/admin/src/server/periods";
import { fakeDb } from "../support/fake-db";
import { revertEntry } from "../support/revert";

type Db = Parameters<typeof createSqlOrgUnitStore>[0];
const now = new Date("2026-10-18T05:00:00Z");
const staff = (permissions: string[]): Principal => ({
  kind: "user",
  userId: "secretary-1",
  active: true,
  assignments: [
    {
      roleId: "r",
      scope: { type: "global" },
      permissions: new Set(normalizePermissions(permissions)),
    },
  ],
});
const secretary = staff(["structure.edit", "periods.edit"]);
const context = () =>
  Promise.resolve({ actorEmail: "sekjen@example.org", requestId: "req-123456", authTime: null });
const as = (principal: Principal) => [() => Promise.resolve(principal), context] as const;

let fake: ReturnType<typeof fakeDb>;
let units: ReturnType<typeof createSqlOrgUnitStore>;
let periodId: string;
const account = (uid: string) => ({
  uid,
  email: `${uid}@example.org`,
  name: `Name of ${uid}`,
  chapterId: "jp",
});
const accounts = {
  get: (uid: string) => Promise.resolve(uid === "ghost" ? null : account(uid)),
  findByEmail: (email: string) =>
    Promise.resolve(email.startsWith("ghost") ? null : account(email.split("@")[0] as string)),
} as unknown as Parameters<typeof createOrgUnitActions>[0]["accounts"];
const actions = () => createOrgUnitActions({ units, accounts, now: () => now });
const auditEntries = () =>
  [...fake.docs.entries()].filter(([p]) => p.startsWith("auditLogs/")).map(([, d]) => d);
const unit = (name: string, code: string, parentId: string | null, type = "direktorat") => ({
  periodId,
  parentId,
  name,
  code,
  type,
  description: "",
  sort: 0,
  active: true,
});
const create = async (name: string, code: string, parentId: string | null, type?: string) => {
  const result = await actions().save(...as(secretary))({
    ...unit(name, code, parentId, type),
    version: null,
  });
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.data.id;
};
const pathOf = async (id: string) => (await units.get(id))?.path;

beforeEach(async () => {
  fake = fakeDb();
  const db = fake.db as unknown as Db;
  units = createSqlOrgUnitStore(db);
  const periods = createPeriodActions({
    periods: createSqlPeriodStore(db),
    now: () => now,
  });
  const saved = await periods.save(...as(secretary))({
    name: "2026/2027",
    cabinet: "Kolaborasi Asiania",
    version: null,
  });
  periodId = saved.ok ? saved.data.id : "";
});

describe("organisation structure (org units)", () => {
  it("stores parentId and the ancestor path; a unit's path covers its role scope", async () => {
    expect(
      await actions().save(...as(staff(["organizations.edit"])))({
        ...unit("Koordinator", "KOOR", null, "sekretaris_jenderal"),
        version: null,
      }),
    ).toEqual({ ok: false, error: "forbidden" });
    const koor = await create("Koordinator", "koor", null, "sekretaris_jenderal");
    const media = await create("Direktorat Media", "MED", koor);
    const design = await create("Bidang Desain", "MED-DSN", media, "biro");
    expect(await units.get(design)).toMatchObject({
      code: "MED-DSN",
      parentId: media,
      path: [koor, media],
      version: 1,
    });
    expect(await pathOf(koor)).toEqual([]);
    expect(auditEntries().at(-1)).toMatchObject({
      module: "structure",
      action: "CREATE",
      resourceType: "orgUnit",
      title: "Bidang Desain",
    });

    const finance = await create("Direktorat Keuangan", "FIN", koor);
    const director: Principal = {
      ...staff([]),
      assignments: [
        {
          roleId: "director",
          scope: { type: "orgUnit", orgUnitId: media },
          permissions: new Set(normalizePermissions(["events.edit"])),
        },
      ],
    };
    const designUnit = await units.get(design);
    const financeUnit = await units.get(finance);
    expect(can(director, "events.edit", { orgUnitPath: orgUnitPath(designUnit!) })).toBe(true);
    expect(can(director, "events.edit", { orgUnitPath: orgUnitPath(financeUnit!) })).toBe(false);

    expect((await units.descendants(koor)).map((u) => u.code).sort()).toEqual([
      "FIN",
      "MED",
      "MED-DSN",
    ]);
    expect((await units.listForPeriod(periodId)).map((u) => u.code)).toEqual([
      "KOOR",
      "FIN",
      "MED",
      "MED-DSN",
    ]);
  });

  it("refuses a duplicate code in the period, a parent from elsewhere and parent changes on save", async () => {
    const koor = await create("Koordinator", "KOOR", null, "sekretaris_jenderal");
    expect(
      await actions().save(...as(secretary))({ ...unit("Again", "koor", null), version: null }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("code")] });
    expect(
      await actions().save(...as(secretary))({ ...unit("Lost", "LOST", "nope"), version: null }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("parent")] });
    expect(
      await actions().save(...as(secretary))({
        ...unit("Lost", "LOST", null),
        periodId: "no-such-period",
        version: null,
      }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("period")] });
    const media = await create("Direktorat Media", "MED", koor);
    expect(
      await actions().save(...as(secretary))({
        ...unit("Direktorat Media", "MED", null),
        id: media,
        version: 1,
      }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("Move")] });
    expect(
      await actions().save(...as(secretary))({
        ...unit("Direktorat Media & Komunikasi", "MEDKOM", koor),
        id: media,
        version: 1,
      }),
    ).toMatchObject({ ok: true, data: { version: 2 } });
    expect(await create("Direktorat Media Baru", "MED", koor)).toBeTruthy();
  });

  it("moving a unit rewrites the whole subtree's paths in one transaction; cycles are refused", async () => {
    const koor = await create("Koordinator", "KOOR", null, "sekretaris_jenderal");
    const sekjen = await create("Sekretaris Jenderal", "SEKJEN", koor, "sekretaris_eksekutif");
    const media = await create("Direktorat Media", "MED", koor);
    const design = await create("Bidang Desain", "MED-DSN", media, "biro");
    const staffUnit = await create("Staf Desain", "MED-DSN-S", design, "biro");

    expect(
      await actions().move(...as(secretary))({ id: media, version: 1, parentId: design }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("inside itself")] });
    expect(
      await actions().move(...as(secretary))({ id: media, version: 1, parentId: media }),
    ).toMatchObject({ error: "refused" });

    expect(
      await actions().move(...as(secretary))({ id: media, version: 1, parentId: sekjen }),
    ).toMatchObject({ ok: true, data: { version: 2 } });
    expect(await units.get(media)).toMatchObject({ parentId: sekjen, path: [koor, sekjen] });
    expect(await pathOf(design)).toEqual([koor, sekjen, media]);
    expect(await pathOf(staffUnit)).toEqual([koor, sekjen, media, design]);
    expect(auditEntries().at(-1)).toMatchObject({ action: "UPDATE", resourceId: media });

    expect(
      await actions().move(...as(secretary))({ id: media, version: 2, parentId: null }),
    ).toMatchObject({ ok: true });
    expect(await pathOf(staffUnit)).toEqual([media, design]);
    expect(
      await actions().move(...as(secretary))({ id: media, version: 2, parentId: koor }),
    ).toMatchObject({ ok: false, error: "conflict" });
  });

  it("keeps the unit's core members and divisions (cabinet photo), in order", async () => {
    const person = (name: string, role: string, head = false) => ({
      name,
      role,
      head,
      photo: null,
    });
    const members = [person("Sari", "Kepala", true), person("Budi", "Sekretaris")];
    const divisions = [
      { name: "Bidang Audit", members: [person("Ayu", "Kepala", true)] },
      { name: "Bidang Desain", members: [] },
    ];
    const saved = await actions().save(...as(secretary))({
      ...unit("Direktorat Media", "MED", null),
      members,
      divisions,
      version: null,
    });
    const id = saved.ok ? saved.data.id : "";
    expect(await units.get(id)).toMatchObject({ members, divisions });
    expect(auditEntries().at(-1)?.["after"]).toMatchObject({ members, divisions });
    fake.docs.set(`orgUnits/${id}`, {
      ...fake.docs.get(`orgUnits/${id}`),
      members: undefined,
      divisions: undefined,
    });
    expect(await units.get(id)).toMatchObject({ members: [], divisions: [] });
  });

  it("saves a core unit as one named person and refuses a team or divisions for it", async () => {
    const person = { name: "Sari", role: "Kepala", head: false, photo: null };
    const core = (extra: Record<string, unknown>) =>
      actions().save(...as(secretary))({
        ...unit("Koordinator", "SEKJEN", null, "sekretaris_jenderal"),
        version: null,
        ...extra,
      });
    expect(await core({ divisions: [{ name: "Bidang Audit", members: [] }] })).toMatchObject({
      ok: false,
      error: "invalid_input",
    });
    expect(await core({ members: [person, person] })).toMatchObject({
      ok: false,
      error: "invalid_input",
    });
    const saved = await core({ members: [person] });
    const stored = await units.get(saved.ok ? saved.data.id : "");
    expect(stored).toMatchObject({
      name: "Sekretaris Jenderal",
      members: [{ name: "Sari", role: "Sekretaris Jenderal", head: true }],
      divisions: [],
    });
  });

  it("keeps team roles to the list and makes Kepala the head", async () => {
    const person = (role: string) => ({ name: "Sari", role, head: false, photo: null });
    const save = (members: unknown[], divisions: unknown[] = []) =>
      actions().save(...as(secretary))({
        ...unit("Direktorat Media", "MED", null),
        members,
        divisions,
        version: null,
      });
    expect(await save([person("Staff")])).toMatchObject({ ok: false, error: "invalid_input" });
    expect(await save([person("Ketua")])).toMatchObject({ ok: false, error: "invalid_input" });
    const saved = await save(
      [person("Kepala"), person("Wakil Kepala")],
      [{ name: "Bidang Audit", members: [person("Staff")] }],
    );
    expect(await units.get(saved.ok ? saved.data.id : "")).toMatchObject({
      members: [{ head: true }, { head: false }],
      divisions: [{ members: [{ role: "Staff", head: false }] }],
    });
  });

  it("takes name and PPI Country from the linked account, not from the form", async () => {
    const save = (userId: string) =>
      actions().save(...as(secretary))({
        ...unit("Direktorat Media", "MED", null),
        members: [
          { name: "Typed", role: "Kepala", head: true, photo: null, chapterId: "xx", userId },
        ],
        divisions: [],
        version: null,
      });
    const saved = await save("sari");
    expect(await units.get(saved.ok ? saved.data.id : "")).toMatchObject({
      members: [{ name: "Name of sari", chapterId: "jp", userId: "sari" }],
    });
    expect(await save("ghost")).toMatchObject({ ok: false, error: "refused" });
  });

  it("looks an account up by e-mail for the editor, for structure editors only", async () => {
    const lookup = (principal: Principal, email: string) =>
      actions().lookup(...as(principal))({ email });
    expect(await lookup(secretary, "Sari@Example.org")).toEqual({
      ok: true,
      data: { userId: "sari", name: "Name of sari", chapterId: "jp" },
    });
    expect(await lookup(secretary, "ghost@example.org")).toMatchObject({
      ok: false,
      error: "refused",
    });
    expect(await lookup(staff([]), "sari@example.org")).toMatchObject({
      ok: false,
      error: "forbidden",
    });
  });

  it("deletes softly a unit without units below it; the delete can be reverted", async () => {
    const koor = await create("Koordinator", "KOOR", null, "sekretaris_jenderal");
    const media = await create("Direktorat Media", "MED", koor);
    expect(
      await actions().remove(...as(staff(["structure.read"])))({ id: media, version: 1 }),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(await actions().remove(...as(secretary))({ id: koor, version: 1 })).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("units below")],
    });
    expect(await actions().remove(...as(secretary))({ id: media, version: 1 })).toMatchObject({
      ok: true,
    });
    const deleted = auditEntries().at(-1);
    expect(deleted).toMatchObject({ action: "DELETE", resourceType: "orgUnit", revertible: true });
    expect((await units.listForPeriod(periodId)).map((u) => u.code)).toEqual(["KOOR"]);
    expect(await actions().remove(...as(secretary))({ id: koor, version: 1 })).toMatchObject({
      ok: true,
    });
    expect(await revertEntry(fake.db, deleted?.["id"] as string, now)).toMatchObject({ ok: true });
    expect((await units.listForPeriod(periodId)).map((u) => u.code)).toEqual(["MED"]);
  });

  it("refuses to delete a unit that still has active appointments", async () => {
    const media = await create("Direktorat Media", "MED", null);
    fake.docs.set("appointments/a1", { orgUnitId: media, periodId, status: "active" });
    expect(await actions().remove(...as(secretary))({ id: media, version: 1 })).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("appointment")],
    });
    fake.docs.set("appointments/a1", { orgUnitId: media, periodId, status: "ended" });
    expect(await actions().remove(...as(secretary))({ id: media, version: 1 })).toMatchObject({
      ok: true,
    });
  });

  it("an archived period's structure is read-only", async () => {
    const koor = await create("Koordinator", "KOOR", null, "sekretaris_jenderal");
    const media = await create("Direktorat Media", "MED", koor);
    const db = fake.db as unknown as Db;
    const periods = createPeriodActions({
      periods: createSqlPeriodStore(db),
      now: () => now,
    });
    const next = await periods.save(...as(secretary))({
      name: "2027/2028",
      cabinet: "Kabinet Berikutnya",
      version: null,
    });
    await periods.activate(...as(secretary))({ id: periodId, version: 1 });
    await periods.activate(...as(secretary))({ id: next.ok ? next.data.id : "", version: 1 });
    expect(
      await actions().save(...as(secretary))({ ...unit("Bidang X", "X", koor), version: null }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("archived")] });
    expect(
      await actions().move(...as(secretary))({ id: media, version: 1, parentId: null }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("archived")] });
    expect(await actions().remove(...as(secretary))({ id: media, version: 1 })).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("archived")],
    });
  });
});
