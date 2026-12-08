import { describe, expect, it } from "vitest";
import {
  divisionRoleTitle,
  roleTitle,
  inTreeOrder,
  activeSeats,
  APPOINTMENT_SEATS,
  CORE_UNIT_TYPES,
  seatLabel,
  seatsFor,
  deskTitle,
  derivedAssignments,
  ORG_UNIT_TYPES,
  normalizeOrgUnit,
  OrgUnitInputSchema,
  PeriodFormSchema,
  SUGGESTED_APPOINTMENT_ROLES,
  type PeriodDesks,
} from "@website/domain/organizations";

const desks = (coordinator = "", signer = ""): { desks: PeriodDesks } => ({
  desks: {
    coordinator: { title: coordinator, orgUnitId: null },
    signer: { title: signer, orgUnitId: null },
  },
});

describe("core unit types follow the new statutes", () => {
  it("has the six new ids and none of the old four (removed, not swapped)", () => {
    expect(CORE_UNIT_TYPES).toEqual([
      "sekretaris_jenderal",
      "wakil_sekretaris_jenderal",
      "sekretaris_eksekutif",
      "wakil_sekretaris_eksekutif",
      "bendahara",
      "wakil_bendahara",
    ]);
    for (const old of ["koordinator", "wakil_koordinator", "sekjen", "wasekjen"]) {
      expect(ORG_UNIT_TYPES).not.toContain(old);
    }
  });

  it("an old id is refused when a unit is saved", () => {
    const unit = {
      periodId: "p1",
      parentId: null,
      name: "Sekretariat",
      code: "SEK",
      description: "",
      sort: 0,
      active: true,
    };
    expect(OrgUnitInputSchema.safeParse({ ...unit, type: "sekjen" }).success).toBe(false);
    expect(OrgUnitInputSchema.safeParse({ ...unit, type: "sekretaris_eksekutif" }).success).toBe(
      true,
    );
  });

  it("a unit can only be Core, Biro or Direktorat", () => {
    const unit = {
      periodId: "p1",
      parentId: null,
      name: "Media",
      code: "MED",
      description: "",
      sort: 0,
      active: true,
    };
    for (const type of [...CORE_UNIT_TYPES, "biro", "direktorat"]) {
      expect(OrgUnitInputSchema.safeParse({ ...unit, type }).success, type).toBe(true);
    }
    for (const type of ["bidang", "divisi", "staf"]) {
      expect(OrgUnitInputSchema.safeParse({ ...unit, type }).success, type).toBe(false);
    }
  });

  it("only a directorate or a bureau has a team and divisions; a core unit is one person", () => {
    const base = {
      periodId: "p1",
      parentId: null,
      name: "Media",
      code: "MED",
      description: "",
      sort: 0,
      active: true,
    };
    const person = {
      name: "Sari",
      role: "Kepala",
      head: true,
      photo: null,
      chapterId: null,
      userId: null,
    };
    const division = { name: "Bidang Audit", members: [person] };
    const parse = (type: string, members: unknown[], divisions: unknown[]) =>
      OrgUnitInputSchema.safeParse({ ...base, type, members, divisions }).success;
    for (const type of CORE_UNIT_TYPES) {
      expect(parse(type, [person], []), type).toBe(true);
      expect(parse(type, [person, person], []), type).toBe(false);
      expect(parse(type, [], [division]), type).toBe(false);
    }
    for (const type of ["direktorat", "biro"]) {
      expect(parse(type, [person, person], [division]), type).toBe(true);
    }
  });

  it("a core unit is named by its type and its person is its head", () => {
    const base = {
      periodId: "p1",
      parentId: null,
      code: "SEK",
      description: "",
      sort: 0,
      active: true,
      divisions: [],
    };
    const person = {
      name: "Sari",
      role: "Kepala",
      head: false,
      photo: null,
      chapterId: null,
      userId: null,
    };
    const core = OrgUnitInputSchema.parse({
      ...base,
      name: "Koordinator",
      type: "sekretaris_jenderal",
      members: [person],
    });
    expect(normalizeOrgUnit(core)).toMatchObject({
      name: "Sekretaris Jenderal",
      members: [{ name: "Sari", role: "Sekretaris Jenderal", head: true }],
    });
    const directorate = OrgUnitInputSchema.parse({
      ...base,
      name: "Direktorat Media",
      type: "direktorat",
      members: [person],
    });
    // in a directorate or a bureau only Kepala is the head
    expect(normalizeOrgUnit(directorate)).toMatchObject({
      members: [{ role: "Kepala", head: true }],
    });
    const deputy = { ...person, role: "Wakil Kepala", head: true };
    expect(normalizeOrgUnit({ ...directorate, members: [deputy] }).members[0]?.head).toBe(false);
  });

  it("a team member's role is Kepala, Wakil Kepala, Sekretaris or Bendahara; a division adds Staff", () => {
    const base = {
      periodId: "p1",
      parentId: null,
      name: "Media",
      code: "MED",
      type: "direktorat",
      description: "",
      sort: 0,
      active: true,
    };
    const person = (role: string) => ({
      name: "Sari",
      role,
      head: false,
      photo: null,
      chapterId: null,
      userId: null,
    });
    const team = (role: string) =>
      OrgUnitInputSchema.safeParse({ ...base, members: [person(role)] }).success;
    const division = (role: string) =>
      OrgUnitInputSchema.safeParse({
        ...base,
        divisions: [{ name: "Bidang Audit", members: [person(role)] }],
      }).success;
    for (const role of ["Kepala", "Wakil Kepala", "Sekretaris", "Bendahara"]) {
      expect(team(role), role).toBe(true);
      expect(division(role), role).toBe(true);
    }
    expect(team("Staff")).toBe(false);
    expect(division("Staff")).toBe(true);
    expect(team("Ketua")).toBe(false);
    expect(division("Ketua")).toBe(false);
  });

  it("the head of a core unit gets the core role, whatever the unit is called", () => {
    const map = SUGGESTED_APPOINTMENT_ROLES;
    for (const type of CORE_UNIT_TYPES) {
      expect(derivedAssignments("head", { id: "u", type }, map)).toEqual([
        { roleId: "officer", scope: { type: "global" } },
        { roleId: map.core[type], scope: { type: "global" } },
      ]);
    }
  });
});

describe("deskTitle", () => {
  it("falls back to the default unit type's title when the period has none", () => {
    expect(deskTitle(null, "coordinator")).toBe("Sekretaris Jenderal");
    expect(deskTitle(null, "signer")).toBe("Sekretaris Eksekutif");
    expect(deskTitle(desks("", "   "), "signer")).toBe("Sekretaris Eksekutif");
  });

  it("uses the period's own title when it is set", () => {
    const period = desks("Ketua Umum", "Sekretaris Umum");
    expect(deskTitle(period, "coordinator")).toBe("Ketua Umum");
    expect(deskTitle(period, "signer")).toBe("Sekretaris Umum");
  });
});

describe("period form: core label and desk titles", () => {
  const base = { name: "2026-2027", cabinet: "Kolaborasi" };

  it("defaults the core label and leaves the titles empty", () => {
    expect(PeriodFormSchema.parse(base)).toMatchObject({
      coreLabel: "Bapelha Inti",
      coordinatorTitle: "",
      signerTitle: "",
    });
  });

  it("takes the label and titles from the form, trimmed", () => {
    expect(
      PeriodFormSchema.parse({
        ...base,
        coreLabel: " Pengurus Harian ",
        coordinatorTitle: " Ketua Umum ",
        signerTitle: "Sekretaris Umum",
      }),
    ).toMatchObject({
      coreLabel: "Pengurus Harian",
      coordinatorTitle: "Ketua Umum",
      signerTitle: "Sekretaris Umum",
    });
  });
});

describe("seats (step 10.2, DEC-20)", () => {
  it("has five seats; a core unit keeps exactly one (the unit is the seat)", () => {
    expect(APPOINTMENT_SEATS).toEqual(["head", "deputy_head", "secretary", "treasurer", "member"]);
    expect(seatsFor({ type: "bendahara" })).toEqual(["head"]);
    expect(seatsFor({ type: "bidang" })).toEqual(APPOINTMENT_SEATS);
  });

  it("seatLabel never repeats the unit type", () => {
    expect(seatLabel("head", { name: "Desain", type: "bidang" })).toBe("Kepala Bidang Desain");
    expect(seatLabel("head", { name: "Bidang Desain", type: "bidang" })).toBe(
      "Kepala Bidang Desain",
    );
    expect(seatLabel("deputy_head", { name: "Media", type: "direktorat" })).toBe(
      "Wakil Kepala Direktorat Media",
    );
    expect(seatLabel("treasurer", { name: "Biro Umum", type: "biro" })).toBe("Bendahara Biro Umum");
    expect(seatLabel("head", { name: "Bendahara Eksekutif", type: "bendahara" })).toBe(
      "Bendahara Eksekutif",
    );
  });

  it("a unit's role map beats the default, per seat", () => {
    const unit = {
      id: "sek",
      type: "biro" as const,
      roleMap: {
        member: { roleId: "secretariat", scope: "global" as const },
        head: { roleId: "bureau-head", scope: "unit" as const },
      },
    };
    const map = SUGGESTED_APPOINTMENT_ROLES;
    expect(derivedAssignments("member", unit, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "secretariat", scope: { type: "global" } },
    ]);
    expect(derivedAssignments("head", unit, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "bureau-head", scope: { type: "orgUnit", orgUnitId: "sek" } },
    ]);
    expect(derivedAssignments("secretary", unit, map)).toEqual([
      { roleId: "officer", scope: { type: "global" } },
      { roleId: "directorate_secretary", scope: { type: "orgUnit", orgUnitId: "sek" } },
    ]);
  });

  it("activeSeats ignores ended, other-period and unit-less seats", () => {
    const units = new Map([["media", { path: ["dirs"], type: "direktorat" as const }]]);
    const seat = (over: Record<string, unknown>) => ({
      orgUnitId: "media",
      seat: "head" as const,
      status: "active" as const,
      periodId: "p1",
      ...over,
    });
    expect(
      activeSeats(
        [
          seat({}),
          seat({ status: "ended" }),
          seat({ periodId: "p0" }),
          seat({ orgUnitId: "gone" }),
          { status: "active", periodId: "p1" } as never,
        ],
        units,
        "p1",
      ),
    ).toEqual([
      { orgUnitId: "media", orgUnitPath: ["dirs", "media"], unitType: "direktorat", seat: "head" },
    ]);
    expect(activeSeats([seat({})], units, undefined)).toEqual([]);
  });
});

describe("tree order by unit type", () => {
  it("puts siblings in the order of their type before name, under their parent", () => {
    const unit = (id: string, name: string, type: string, parentId: string | null = null) => ({
      id,
      name,
      type: type as never,
      parentId,
      sort: 0,
    });
    const ordered = inTreeOrder([
      unit("b", "Biro A", "biro"),
      unit("d", "Direktorat Z", "direktorat"),
      unit("w", "Wakil", "wakil_sekretaris_jenderal"),
      unit("s", "Sekjen", "sekretaris_jenderal"),
      unit("c", "Direktorat A", "direktorat"),
    ]);
    expect(ordered.map((u) => u.id)).toEqual(["s", "w", "c", "d", "b"]);
  });

  it("ranks a unit without a type first", () => {
    const base = { name: "n", parentId: null, sort: 0 };
    const ordered = inTreeOrder([
      { ...base, id: "b", type: "biro" as const },
      { ...base, id: "x" },
    ]);
    expect(ordered.map((u) => u.id)).toEqual(["x", "b"]);
  });
});

describe("role titles on the public unit page", () => {
  it("spells a team role out in English with its unit, a Bidang role with its Bidang", () => {
    const media = { type: "direktorat" as const, name: "Komunikasi Digital" };
    expect(roleTitle("Kepala", media)).toBe("Director of Komunikasi Digital");
    expect(roleTitle("Wakil Kepala", media)).toBe("Deputy Director of Komunikasi Digital");
    expect(roleTitle("Sekretaris", media)).toBe("Secretary of Directorate Komunikasi Digital");
    expect(roleTitle("Bendahara", { type: "biro", name: "Media" })).toBe(
      "Treasurer of Bureau Media",
    );
    expect(roleTitle("Kepala", { type: "biro", name: "Media" })).toBe("Head of Bureau Media");
    expect(divisionRoleTitle("Staff", "Audit")).toBe("Staff of Bidang Audit");
    expect(divisionRoleTitle("Wakil Kepala", "Audit")).toBe("Deputy Head of Bidang Audit");
    // An unlisted role stays as stored; a unit that is not a Directorate or Bureau shows it bare.
    expect(roleTitle("Anggota", media)).toBe("Anggota of Directorate Komunikasi Digital");
    expect(roleTitle("Kepala", { type: "bidang", name: "Audit" })).toBe("Kepala");
    expect(divisionRoleTitle("Anggota", "Audit")).toBe("Anggota of Bidang Audit");
  });
});
