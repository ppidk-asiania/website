import { beforeEach, describe, expect, it } from "vitest";
import { createSqlOrgUnitReader } from "@website/db/sql";
import { fakeDb } from "../support/fake-db";

type Db = Parameters<typeof createSqlOrgUnitReader>[0];
let fake: ReturnType<typeof fakeDb>;
const chart = () => createSqlOrgUnitReader(fake.db as unknown as Db).activeChart();
const unit = (periodId: string, name: string, over: Record<string, unknown> = {}) => ({
  periodId,
  parentId: null,
  path: [],
  name,
  code: name.toUpperCase(),
  type: "sekretaris_jenderal",
  description: "private notes",
  sort: 0,
  active: true,
  members: [{ name: "Someone", role: "Head", head: true, photo: null }],
  divisions: [],
  deletedAt: null,
  ...over,
});

beforeEach(() => {
  fake = fakeDb();
});

const page = () => createSqlOrgUnitReader(fake.db as unknown as Db);
const person = (name: string, chapterId: string | null = null) => ({
  name,
  role: "Kepala",
  head: true,
  photo: null,
  chapterId,
});

describe("public unit pages", () => {
  it("names the active period and its cabinet", async () => {
    expect(await page().activePeriod()).toBeNull();
    fake.docs.set("settings/activePeriod", { periodId: "p1" });
    fake.docs.set("periods/p1", { name: "2026/2027", cabinet: "Kabinet Elevasi" });
    expect(await page().activePeriod()).toEqual({
      id: "p1",
      name: "2026/2027",
      cabinet: "Kabinet Elevasi",
    });
  });

  beforeEach(() => {
    fake.docs.set("settings/activePeriod", { periodId: "p1" });
  });

  it("shows a live unit of the active period with its team and divisions, nothing private", async () => {
    fake.docs.set(
      "orgUnits/d1",
      unit("p1", "Direktorat Media", {
        type: "direktorat",
        members: [person("Sari", "jp")],
        divisions: [{ name: "Audit", members: [person("Ayu")] }],
      }),
    );
    expect(await page().activeUnit("direktorat-media")).toEqual({
      id: "d1",
      name: "Direktorat Media",
      type: "direktorat",
      members: [{ name: "Sari", role: "Kepala", photo: null, chapterId: "jp" }],
      divisions: [
        { name: "Audit", members: [{ name: "Ayu", role: "Kepala", photo: null, chapterId: null }] },
      ],
    });
  });

  it("hides a unit of another period, a deleted one and an inactive one", async () => {
    fake.docs.set("orgUnits/a", unit("p2", "Other"));
    fake.docs.set("orgUnits/b", unit("p1", "Deleted", { deletedAt: new Date() }));
    fake.docs.set("orgUnits/c", unit("p1", "Inactive", { active: false }));
    for (const slug of ["other", "deleted", "inactive", "missing"])
      expect(await page().activeUnit(slug)).toBeNull();
  });

  it("shows another public period, finding a unit by the slug of its name, never a draft", async () => {
    fake.docs.set("periods/p1", { name: "2026/2027", cabinet: "", status: "active" });
    fake.docs.set("periods/p0", { name: "2025/2026", cabinet: "", status: "archived" });
    fake.docs.set("periods/px", { name: "2027/2028", cabinet: "", status: "draft" });
    fake.docs.set("orgUnits/new", unit("p1", "Media", { code: "MEDIA", type: "direktorat" }));
    fake.docs.set(
      "orgUnits/old",
      unit("p0", "Media", { code: "MEDIA", type: "direktorat", members: [person("Lama")] }),
    );
    fake.docs.set("orgUnits/draft", unit("px", "Media", { code: "MEDIA", type: "direktorat" }));

    expect((await page().periods()).map((p) => p.name)).toEqual(["2026/2027", "2025/2026"]);
    expect((await page().activeUnit("media", "p0"))?.members[0]?.name).toBe("Lama");
    expect(await page().activeUnit("media", "px")).toBeNull();
    expect((await page().activePeriod("p0"))?.name).toBe("2025/2026");
    expect(await page().activePeriod("px")).toBeNull();
  });

  it("lists the six core units with their person, in order, on one page", async () => {
    fake.docs.set(
      "orgUnits/w",
      unit("p1", "Wakil", { type: "wakil_sekretaris_jenderal", members: [person("Budi", "id")] }),
    );
    fake.docs.set(
      "orgUnits/s",
      unit("p1", "Sekjen", { type: "sekretaris_jenderal", members: [person("Sari")] }),
    );
    fake.docs.set("orgUnits/d", unit("p1", "Direktorat", { type: "direktorat" }));
    expect((await page().activeCore()).map((u) => [u.type, u.members[0]?.name])).toEqual([
      ["sekretaris_jenderal", "Sari"],
      ["wakil_sekretaris_jenderal", "Budi"],
    ]);
  });
});

describe("public org chart (admin Structure of the active period)", () => {
  it("is empty without an active period", async () => {
    fake.docs.set("orgUnits/u1", unit("p1", "Sekjen"));
    expect(await chart()).toEqual([]);
  });

  it("lists only the active period's live units, as id, parent, name and type", async () => {
    fake.docs.set("settings/activePeriod", { periodId: "p1" });
    fake.docs.set("orgUnits/u1", unit("p1", "Sekjen"));
    fake.docs.set(
      "orgUnits/u2",
      unit("p1", "Wasekjen", { parentId: "u1", type: "wakil_sekretaris_jenderal", sort: 1 }),
    );
    fake.docs.set("orgUnits/u3", unit("p2", "Other period"));
    fake.docs.set("orgUnits/u4", unit("p1", "Deleted", { deletedAt: new Date() }));
    fake.docs.set("orgUnits/u5", unit("p1", "Inactive", { active: false }));

    expect(await chart()).toEqual([
      { id: "u1", parentId: null, name: "Sekjen", type: "sekretaris_jenderal" },
      { id: "u2", parentId: "u1", name: "Wasekjen", type: "wakil_sekretaris_jenderal" },
    ]);
  });
});
