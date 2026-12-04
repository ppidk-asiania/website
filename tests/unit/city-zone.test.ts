import { describe, expect, it } from "vitest";
import { zoneOf } from "../../apps/web/src/lib/city-zone";

describe("the time zone of a city", () => {
  it("is the country's zone when it has just one", () => {
    expect(zoneOf("JP", "Tokyo")).toBe("Asia/Tokyo");
    expect(zoneOf("SG", "")).toBe("Asia/Singapore");
  });

  it("follows the state where a country spans several zones", () => {
    expect(zoneOf("AU", "Western Australia")).toBe("Australia/Perth");
    expect(zoneOf("AU", "Victoria")).toBe("Australia/Melbourne");
    expect(zoneOf("MY", "Sarawak")).toBe("Asia/Kuching");
  });

  it("falls back to the main zone of such a country", () => {
    expect(zoneOf("AU", "Somewhere")).toBe("Australia/Sydney");
    expect(zoneOf("CN", "Beijing")).toBe("Asia/Shanghai");
  });

  it("is unknown for a country with no zone", () => {
    expect(zoneOf("", "")).toBeUndefined();
    expect(zoneOf("ZZ", "")).toBeUndefined();
  });
});
