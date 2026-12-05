import { describe, expect, it } from "vitest";
import { cities, countryCodes, provinces } from "../../apps/web/src/server/locations";

describe("address locations", () => {
  it("offers Asia and Oceania only", () => {
    const codes = countryCodes();
    expect(codes).toEqual(expect.arrayContaining(["JP", "ID", "SA", "TR", "AU", "NZ", "FJ"]));
    for (const other of ["DE", "US", "BR", "EG", "RU", "GB"]) expect(codes).not.toContain(other);
  });

  it("lists provinces and their cities by name", () => {
    expect(provinces("JP")).toContain("Tokyo");
    expect(cities("JP", "Tokyo").length).toBeGreaterThan(0);
  });

  it("answers an unknown country or province with nothing", () => {
    expect(provinces("DE")).toEqual([]);
    expect(cities("JP", "Nowhere")).toEqual([]);
  });
});
