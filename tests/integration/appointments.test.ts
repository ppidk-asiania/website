import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountAdmin } from "@website/auth";
import {
  createSqlAccountStore,
  createSqlMemberProfileStore,
  createSqlAppointmentStore,
  createSqlOrgUnitStore,
  createSqlRoleStore,
  createSqlUserStore,
} from "@website/db/sql";
import { createMemoryPasskeyStore } from "@website/db/memory";
import {
  derivedAssignments,
  SUGGESTED_APPOINTMENT_ROLES,
  type OrgUnit,
} from "@website/domain/organizations";
import { createLogger } from "@website/observability";
import { can, normalizePermissions, type Principal } from "@website/permissions";
import { createAccountActions } from "../../apps/admin/src/server/accounts";
import { createAppointmentActions } from "../../apps/admin/src/server/appointments";
import { fakeDb } from "../support/fake-db";

type Db = Parameters<typeof createSqlAppointmentStore>[0];
const now = new Date("2026-11-02T03:00:00Z");
const unit = (id: string, type: OrgUnit["type"], periodId = "p2026") => ({
  periodId,
  parentId: null,
  path: id === "koor" ? [] : ["koor"],
  name: id,
  code: id.toUpperCase(),
  type,
  description: "",
  sort: 0,
  active: true,
  version: 1,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  deletedAt: null,
});
const role = (permissions: string[]) => ({
  name: "Role",
  permissions: normalizePermissions(permissions),
  version: 1,
  deletedAt: null,
});

const passkey = (userId: string) => ({
  id: `pk-${userId}`,
  userId,
  publicKey: "k",
  counter: 0,
  transports: [],
  createdAt: new Date(0),
  lastUsedAt: null,
  name: "",
  device: "",
});

let fake: ReturnType<typeof fakeDb>;
let revokeSessions: ReturnType<typeof vi.fn<(uid: string) => Promise<void>>>;
let methods: Record<string, { providers: string[] }>;
let passkeys: ReturnType<typeof createMemoryPasskeyStore>;
let logLines: string[];
let actions: ReturnType<typeof createAppointmentActions>;
let appointments: ReturnType<typeof createSqlAppointmentStore>;

const principalOf = async (uid: string) =>
  (await createSqlUserStore(fake.db as unknown as Db).findPrincipalByUid(uid)) as Principal;
const context = () =>
  Promise.resolve({
    actorEmail: "x@ppiasiania.example",
    requestId: "req-123456",
    authTime: Date.now() / 1000,
  });
const as = (uid: string) => [() => principalOf(uid), context] as const;
const appointInput = (email: string, orgUnitId: string, seat: string, title = "Pengurus") => ({
  email,
  orgUnitId,
  seat,
  title,
});
const assignmentsOf = (uid: string) =>
  fake.docs.get(`users/${uid}`)?.["roleAssignments"] as Array<Record<string, unknown>>;

beforeEach(async () => {
  fake = fakeDb();
  const db = fake.db as unknown as Db;
  fake.docs.set("settings/activePeriod", { periodId: "p2026" });
  fake.docs.set("periods/p2026", { status: "active" });
  fake.docs.set("orgUnits/koor", unit("koor", "sekretaris_jenderal"));
  fake.docs.set("orgUnits/media", unit("media", "direktorat"));
  fake.docs.set("orgUnits/old", unit("old", "direktorat", "p2025"));
  fake.docs.set("roles/officer", role(["events.read", "structure.read"]));
  fake.docs.set("roles/director", role(["events.edit", "appointments.read"]));
  fake.docs.set("roles/directorate_secretary", role(["events.edit"]));
  fake.docs.set("roles/coordinator", role(["appointments.edit", "structure.edit", "events.edit"]));
  fake.docs.set("roles/secretary_general", role(["appointments.edit", "structure.edit"]));
  fake.docs.set("roles/treasurer", role(["periods.read"]));
  const user = (uid: string, roleIds: string[]) => ({
    uid,
    email: `${uid}@ppiasiania.example`,
    name: uid,
    status: "active",
    version: 1,
    roleAssignments: roleIds.map((roleId) => ({ roleId, scope: { type: "global" } })),
    roleIds,
  });
  fake.docs.set("users/boss", user("boss", ["superadmin"]));
  fake.docs.set("users/ana", user("ana", ["visitor"]));
  fake.docs.set("users/rio", user("rio", ["visitor"]));
  fake.docs.set("users/sec", {
    ...user("sec", []),
    roleAssignments: [{ roleId: "secretary_general", scope: { type: "global" } }],
    roleIds: ["secretary_general"],
  });
  methods = {
    ana: { providers: ["google.com"] },
    rio: { providers: ["google.com"] },
    boss: { providers: ["google.com"] },
  };
  passkeys = createMemoryPasskeyStore();
  for (const uid of ["ana", "rio", "boss"]) await passkeys.add(passkey(uid));
  revokeSessions = vi.fn((_uid: string) => Promise.resolve());
  const authAdmin: AccountAdmin = {
    signInMethods: (uid) => Promise.resolve(methods[uid] ?? { providers: [] }),
    setDisabled: () => Promise.resolve(),
    revokeSessions,
  };
  logLines = [];
  appointments = createSqlAppointmentStore(db);
  actions = createAppointmentActions({
    appointments,
    accounts: createSqlAccountStore(db),
    units: createSqlOrgUnitStore(db),
    roles: createSqlRoleStore(db),
    passkeys,
    authAdmin,
    logger: createLogger({ service: "admin", write: (line) => logLines.push(line) }),
    now: () => now,
  });
});

describe("derived roles of an appointment (B7, PPIDK PenugasanService)", () => {
  const map = SUGGESTED_APPOINTMENT_ROLES;
  const media = { id: "media", type: "direktorat" as const };
  it("everyone is an officer; heads and secretaries get their unit; core seats are global", () => {
    expect(derivedAssignments("member", media, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
    ]);
    expect(derivedAssignments("head", media, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "director", scope: { type: "orgUnit", orgUnitId: "media" } },
    ]);
    expect(derivedAssignments("secretary", { id: "dsn", type: "bidang" }, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "directorate_secretary", scope: { type: "orgUnit", orgUnitId: "dsn" } },
    ]);
    expect(derivedAssignments("head", { id: "koor", type: "sekretaris_jenderal" }, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "coordinator", scope: { type: "global" } },
    ]);
    expect(
      derivedAssignments("secretary", { id: "sj", type: "sekretaris_eksekutif" }, map),
    ).toEqual([{ roleId: "officer", scope: { type: "global" } }]);
  });
});

describe("appointments → roles (B7)", () => {
  it("the mapping is data: roles.edit saves it; only existing custom roles", async () => {
    expect(
      await actions.saveRoleMap(...as("sec"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null }),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(
      await actions.saveRoleMap(...as("boss"))({
        map: { ...SUGGESTED_APPOINTMENT_ROLES, officer: "superadmin" },
        version: null,
      }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("superadmin")] });
    expect(
      await actions.saveRoleMap(...as("boss"))({
        map: { ...SUGGESTED_APPOINTMENT_ROLES, unitHead: "ghost" },
        version: null,
      }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("ghost")] });
    expect(
      await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null }),
    ).toEqual({ ok: true, data: { version: 1 } });
    expect(await appointments.getRoleMap()).toMatchObject({
      map: SUGGESTED_APPOINTMENT_ROLES,
      version: 1,
    });
  });

  it("appointing writes the appointment and its period-bound roles in one go", async () => {
    expect(
      await actions.appoint(...as("boss"))(appointInput("ana@ppiasiania.example", "media", "head")),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("appointment roles")] });
    await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null });

    const result = await actions.appoint(...as("boss"))(
      appointInput("ana@ppiasiania.example", "media", "head", "Direktur Media"),
    );
    expect(result).toMatchObject({ ok: true });
    const id = result.ok ? result.data.id : "";
    expect(await appointments.get(id)).toMatchObject({
      userId: "ana",
      periodId: "p2026",
      orgUnitId: "media",
      seat: "head",
      title: "Direktur Media",
      status: "active",
      startsOn: "2026-11-02",
      endsOn: null,
      name: "ana",
    });
    expect(assignmentsOf("ana")).toEqual([
      {
        roleId: "visitor",
        scope: { type: "global" },
        periodId: null,
        source: "manual",
        revokedAt: null,
        appointmentId: null,
      },
      {
        roleId: "officer",
        scope: { type: "global" },
        periodId: "p2026",
        source: "appointment",
        revokedAt: null,
        appointmentId: id,
      },
      {
        roleId: "director",
        scope: { type: "orgUnit", orgUnitId: "media" },
        periodId: "p2026",
        source: "appointment",
        revokedAt: null,
        appointmentId: id,
      },
    ]);
    const ana = await principalOf("ana");
    expect(can(ana, "events.edit", { orgUnitPath: ["koor", "media"] })).toBe(true);
    expect(can(ana, "events.edit", { orgUnitPath: ["koor", "finance"] })).toBe(false);
    expect(revokeSessions).toHaveBeenCalledWith("ana");
    expect(logLines.join()).toContain("staff.role_changed");
    const audit = [...fake.docs.entries()]
      .filter(([p]) => p.startsWith("auditLogs/"))
      .map(([, d]) => d);
    expect(audit.slice(-2)).toMatchObject([
      { module: "appointments", action: "CREATE", resourceType: "appointment", resourceId: id },
      { module: "users", action: "UPDATE", resourceId: "ana", revertible: false },
    ]);
    expect((await appointments.listForPeriod("p2026")).map((a) => a.id)).toEqual([id]);
    expect((await appointments.activeForUser("ana")).map((a) => a.id)).toEqual([id]);

    fake.docs.set("settings/activePeriod", { periodId: "p2027" });
    expect(await appointments.activeForUser("ana")).toEqual([]);
    expect(can(await principalOf("ana"), "events.edit", { orgUnitPath: ["koor", "media"] })).toBe(
      false,
    );
  });

  it("refuses self-appointment, escalation, a missing second factor, other periods and duplicates", async () => {
    await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null });
    const map = fake.docs.get("settings/appointmentRoles") as { version: number };
    expect(
      await actions.saveRoleMap(...as("boss"))({
        map: SUGGESTED_APPOINTMENT_ROLES,
        version: map.version,
      }),
    ).toMatchObject({ ok: true });
    expect(
      [...fake.docs.values()].filter(
        (d) => d["resourceType"] === "appointmentRoles" && d["action"] === "UPDATE",
      ),
    ).toHaveLength(1);
    const refused = async (uid: string, input: ReturnType<typeof appointInput>, text: string) =>
      expect(await actions.appoint(...as(uid))(input)).toMatchObject({
        error: "refused",
        issues: [expect.stringContaining(text)],
      });
    await refused("boss", appointInput("boss@ppiasiania.example", "media", "member"), "your own");
    await refused(
      "sec",
      appointInput("ana@ppiasiania.example", "media", "head"),
      "permissions you hold",
    );
    await refused(
      "boss",
      appointInput("sec@ppiasiania.example", "media", "member"),
      "second sign-in",
    );
    await refused("boss", appointInput("ana@ppiasiania.example", "old", "member"), "active period");
    await refused(
      "boss",
      appointInput("nobody@ppiasiania.example", "media", "member"),
      "No account",
    );
    expect(
      await actions.appoint(...as("boss"))(
        appointInput("ana@ppiasiania.example", "media", "member"),
      ),
    ).toMatchObject({ ok: true });
    await refused("boss", appointInput("ana@ppiasiania.example", "media", "head"), "already");
    fake.docs.delete("roles/director");
    await refused("boss", appointInput("rio@ppiasiania.example", "media", "head"), "director");
    await refused("boss", appointInput("rio@ppiasiania.example", "ghost-unit", "member"), "unit");
  });

  it("ending an appointment revokes exactly the roles it created and ends the sessions", async () => {
    await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null });
    const head = await actions.appoint(...as("boss"))(
      appointInput("ana@ppiasiania.example", "media", "head"),
    );
    fake.docs.set("orgUnits/pr", unit("pr", "bidang"));
    const koor = await actions.appoint(...as("boss"))(
      appointInput("ana@ppiasiania.example", "pr", "member"),
    );
    const headId = head.ok ? head.data.id : "";
    const ana = await createSqlAccountStore(fake.db as unknown as Db).get("ana");
    await createAccountActions({
      accounts: createSqlAccountStore(fake.db as unknown as Db),
      memberProfiles: createSqlMemberProfileStore(fake.db as unknown as Db),
      roles: createSqlRoleStore(fake.db as unknown as Db),
      passkeys,
      sendInvite: () => Promise.resolve("logged"),
      authAdmin: {
        signInMethods: () => Promise.resolve({ providers: ["google.com"] }),
        setDisabled: () => Promise.resolve(),
        revokeSessions: () => Promise.resolve(),
      },
      logger: createLogger({ service: "admin", write: () => undefined }),
    }).assignRole(...as("boss"))({
      uid: "ana",
      version: ana?.version ?? 0,
      roleId: "director",
      scope: { type: "orgUnit", orgUnitId: "media" },
    });
    revokeSessions.mockClear();

    expect(await actions.end(...as("boss"))({ id: headId, version: 1, status: "ended" })).toEqual({
      ok: true,
      data: { version: 2 },
    });
    expect(await appointments.get(headId)).toMatchObject({ status: "ended", endsOn: "2026-11-02" });
    const after = assignmentsOf("ana");
    const live = after
      .filter((a) => a["revokedAt"] === null)
      .map((a) => [a["roleId"], a["source"]]);
    expect(live).toEqual([
      ["visitor", "manual"],
      ["officer", "appointment"],
      ["director", "manual"],
    ]);
    expect(
      after.filter((a) => a["appointmentId"] === headId && a["revokedAt"] !== null),
    ).toHaveLength(2);
    expect(revokeSessions).toHaveBeenCalledWith("ana");

    expect(
      await actions.end(...as("boss"))({ id: headId, version: 2, status: "ended" }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("already ended")] });
    const koorId = koor.ok ? koor.data.id : "";
    fake.docs.set("users/ana", {
      ...fake.docs.get("users/ana"),
      roleAssignments: [
        ...assignmentsOf("ana"),
        { roleId: "superadmin", scope: { type: "global" } },
      ],
    });
    expect(
      await actions.end(...as("ana"))({ id: koorId, version: 1, status: "revoked" }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("your own")] });
  });

  it("an appointment role cannot be removed by hand on the Users page", async () => {
    await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null });
    await actions.appoint(...as("boss"))(appointInput("ana@ppiasiania.example", "media", "head"));
    const accounts = createSqlAccountStore(fake.db as unknown as Db);
    const ana = await accounts.get("ana");
    const users = createAccountActions({
      accounts,
      memberProfiles: createSqlMemberProfileStore(fake.db as unknown as Db),
      roles: createSqlRoleStore(fake.db as unknown as Db),
      passkeys: createMemoryPasskeyStore(),
      sendInvite: () => Promise.resolve("logged"),
      authAdmin: {
        signInMethods: () => Promise.resolve({ providers: [] }),
        setDisabled: () => Promise.resolve(),
        revokeSessions: () => Promise.resolve(),
      },
      logger: createLogger({ service: "admin", write: () => undefined }),
    });
    expect(
      await users.revokeRole(...as("boss"))({
        uid: "ana",
        version: ana?.version ?? 0,
        roleId: "director",
        scope: { type: "orgUnit", orgUnitId: "media" },
        periodId: "p2026",
      }),
    ).toMatchObject({ error: "refused", issues: [expect.stringContaining("appointment")] });
  });
});

describe("officers: seats inside a unit (step 10.2, DEC-20)", () => {
  beforeEach(async () => {
    await actions.saveRoleMap(...as("boss"))({ map: SUGGESTED_APPOINTMENT_ROLES, version: null });
    for (const uid of ["ana", "rio", "sec", "boss", "zed"]) {
      methods[uid] = { providers: ["google.com"] };
      if ((await passkeys.listByUser(uid)).length === 0) await passkeys.add(passkey(uid));
    }
    fake.docs.set("users/zed", {
      ...fake.docs.get("users/ana"),
      uid: "zed",
      email: "zed@ppiasiania.example",
    });
  });
  const appoint = (email: string, unitId: string, seat: string) =>
    actions.appoint(...as("boss"))(appointInput(email, unitId, seat));

  it("a unit holds the five seats; only one head", async () => {
    for (const [email, seat] of [
      ["ana@ppiasiania.example", "head"],
      ["rio@ppiasiania.example", "deputy_head"],
      ["sec@ppiasiania.example", "treasurer"],
    ] as const) {
      expect(await appoint(email, "media", seat)).toMatchObject({ ok: true });
    }
    expect(await appoint("zed@ppiasiania.example", "media", "head")).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("one head")],
    });
    expect(await appoint("zed@ppiasiania.example", "media", "secretary")).toMatchObject({
      ok: true,
    });
    expect((await appointments.listForPeriod("p2026")).map((a) => a.seat)).toEqual([
      "head",
      "deputy_head",
      "treasurer",
      "secretary",
    ]);
  });

  it("a core unit has one seat: its head", async () => {
    expect(await appoint("ana@ppiasiania.example", "koor", "member")).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("one seat")],
    });
    expect(await appoint("ana@ppiasiania.example", "koor", "head")).toMatchObject({ ok: true });
  });

  it("the unit's role map (roles.edit) beats the default and applies to the next appointment", async () => {
    const roleMap = { member: { roleId: "treasurer", scope: "global" } };
    const save = (uid: string, map: object = roleMap) =>
      actions.saveUnitRoleMap(...as(uid))({ orgUnitId: "media", version: 1, roleMap: map });
    expect(await save("sec")).toEqual({ ok: false, error: "forbidden" });
    expect(await save("boss", { member: { roleId: "ghost", scope: "global" } })).toMatchObject({
      error: "refused",
      issues: [expect.stringContaining("ghost")],
    });
    await appoint("rio@ppiasiania.example", "media", "member");
    expect(await save("boss")).toEqual({ ok: true, data: { version: 2 } });
    expect(await createSqlOrgUnitStore(fake.db as unknown as Db).get("media")).toMatchObject({
      roleMap,
    });
    const result = await appoint("ana@ppiasiania.example", "media", "member");
    const live = (uid: string) =>
      assignmentsOf(uid)
        .filter((a) => a["source"] === "appointment" && a["revokedAt"] === null)
        .map((a) => a["roleId"]);
    expect(live("rio")).toEqual(["officer"]);
    expect(live("ana")).toEqual(["officer", "treasurer"]);
    await actions.end(...as("boss"))({
      id: result.ok ? result.data.id : "",
      version: 1,
      status: "ended",
    });
    expect(live("ana")).toEqual([]);
  });

  it("activeSeats reads the unit's type and path; ended seats drop out", async () => {
    const made = await appoint("ana@ppiasiania.example", "media", "deputy_head");
    expect(await appointments.activeSeats("ana")).toEqual([
      {
        orgUnitId: "media",
        orgUnitPath: ["koor", "media"],
        unitType: "direktorat",
        seat: "deputy_head",
      },
    ]);
    await actions.end(...as("boss"))({
      id: made.ok ? made.data.id : "",
      version: 1,
      status: "ended",
    });
    expect(await appointments.activeSeats("ana")).toEqual([]);
  });
});
