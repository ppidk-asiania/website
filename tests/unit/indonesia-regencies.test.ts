import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INDONESIA_PROVINCES } from "@website/domain/members";
import data from "../../apps/web/src/lib/indonesia-regencies.json";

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
});
