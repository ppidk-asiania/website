import { describe, expect, it } from "vitest";
import { universitySections } from "../../apps/web/src/lib/university-query";

const country = (countryCode: string, count: number) => ({
  countryCode,
  campuses: Array.from({ length: count }, (_, i) => ({ id: `${countryCode}${i}` })),
});
const all = [country("AU", 30), country("JP", 120), country("SG", 50)];
const summary = (open: string, filtered = false) =>
  universitySections(all, open, filtered).map((c) => [c.countryCode, c.total, c.campuses.length]);

describe("university directory by country", () => {
  it("starts with every country closed: its total, but none of its campuses", () => {
    expect(summary("")).toEqual([
      ["AU", 30, 0],
      ["JP", 120, 0],
      ["SG", 50, 0],
    ]);
    expect(universitySections(all, "", false)[1]).toMatchObject({
      open: false,
      toggle: "JP",
      more: null,
    });
  });

  it("opens a country with its first 50, then 50 more at a time, until all are shown", () => {
    const at = (open: string) => universitySections(all, open, false)[1];
    expect(at("JP")).toMatchObject({ open: true, toggle: "", more: "JP.100" });
    expect(at("JP")?.campuses).toHaveLength(50);
    expect(at("JP.100")?.campuses).toHaveLength(100);
    expect(at("JP.100")?.more).toBe("JP.150");
    expect(at("JP.150")?.campuses).toHaveLength(120);
    expect(at("JP.150")?.more).toBeNull();
    expect(universitySections(all, "SG", false)[2]?.more).toBeNull();
  });

  it("keeps the other open countries when one opens, grows or closes", () => {
    const [au, jp] = universitySections(all, "JP.100,SG", false);
    expect(au?.toggle).toBe("JP.100,SG,AU");
    expect(jp?.toggle).toBe("SG");
    expect(jp?.more).toBe("JP.150,SG");
  });

  it("opens every match of a search or country filter", () => {
    expect(summary("", true)).toEqual([
      ["AU", 30, 30],
      ["JP", 120, 50],
      ["SG", 50, 50],
    ]);
    expect(universitySections(all, "", true)[1]?.more).toBe("JP.100");
  });

  it("ignores what is not a country, and counts below one step", () => {
    expect(summary("jp,JPN,<b>,AU.x,JP.3")).toEqual([
      ["AU", 30, 0],
      ["JP", 120, 50],
      ["SG", 50, 0],
    ]);
  });
});
