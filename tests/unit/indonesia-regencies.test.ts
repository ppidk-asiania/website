import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INDONESIA_PROVINCES } from "@website/domain/members";
import data from "../../apps/web/src/lib/indonesia-regencies.json";
import outlines from "../../apps/web/src/lib/indonesia-outlines.json";
import { ISLANDS, islandOf } from "../../apps/web/src/lib/indonesia-islands";

const FILE = "apps/web/src/lib/indonesia-regencies.json";
const shapes = Object.entries(
  data.provinces as unknown as Record<string, { items: [string, string][] }>,
);

describe("Indonesian regency map data", () => {
  it("uses only provinces and regencies of the members domain list, each once", () => {
    const seen = new Set<string>();
    for (const [province, { items }] of shapes) {
      const known = INDONESIA_PROVINCES.find((p) => p.name === province);
      expect(known, province).toBeDefined();
      for (const [name, path] of items) {
        expect(known?.regencies, `${province} / ${name}`).toContain(name);
        expect(path.startsWith("M")).toBe(true);
        expect(seen.has(name), `duplicate ${name}`).toBe(false);
        seen.add(name);
      }
    }
  });

  it("covers nearly every regency and city, and stays small enough to ship", () => {
    const total = INDONESIA_PROVINCES.reduce((n, p) => n + p.regencies.length, 0);
    const drawn = shapes.reduce((n, [, { items }]) => n + items.length, 0);
    expect(drawn / total).toBeGreaterThan(0.93);
    expect(statSync(FILE).size).toBeLessThan(700_000);
  });

  it("has a light outline for every province and island of the map, and stays light", () => {
    const names = shapes.map(([province]) => province);
    expect(Object.keys(outlines.provinces).sort()).toEqual([...names].sort());
    expect(Object.keys(outlines.islands).sort()).toEqual(
      ISLANDS.filter((k) => names.some((p) => islandOf(p) === k)).sort(),
    );
    for (const path of [...Object.values(outlines.provinces), ...Object.values(outlines.islands)])
      expect(path).toMatch(/^M-?\d+ -?\d+(l-?\d+ -?\d+)+z/); // whole units only: the map reads it by number
    expect(statSync("apps/web/src/lib/indonesia-outlines.json").size).toBeLessThan(120_000);
  });
});
