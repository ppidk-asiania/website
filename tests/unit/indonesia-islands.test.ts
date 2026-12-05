import { describe, expect, it } from "vitest";
import { INDONESIA_PROVINCES } from "@website/domain/members";
import { ISLANDS, islandOf } from "../../apps/web/src/lib/indonesia-islands";

describe("islandOf", () => {
  it("places every province on an island, with every island used", () => {
    const placed = INDONESIA_PROVINCES.map((p) => islandOf(p.name));
    expect(placed).not.toContain("");
    expect(new Set(placed)).toEqual(new Set(ISLANDS));
  });

  it("knows a few by name", () => {
    expect(islandOf("Daerah Khusus Ibukota Jakarta")).toBe("java");
    expect(islandOf("Kepulauan Riau")).toBe("sumatra");
    expect(islandOf("Gorontalo")).toBe("sulawesi");
    expect(islandOf("Bali")).toBe("nusa");
    expect(islandOf("Nowhere")).toBe("");
  });
});
