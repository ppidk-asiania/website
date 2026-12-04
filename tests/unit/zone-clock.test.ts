import { describe, expect, it } from "vitest";
import {
  angleOf,
  gmtLabel,
  groupZones,
  indexAtAngle,
  parseOffset,
} from "../../apps/web/src/lib/zone-clock";

const NOON_UTC = new Date("2026-06-15T12:00:00Z");

describe("time zone clock", () => {
  it("reads the offset text the platform gives", () => {
    expect(parseOffset("GMT+05:30")).toBe(330);
    expect(parseOffset("GMT-03:30")).toBe(-210);
    expect(parseOffset("GMT")).toBe(0);
  });

  it("writes an offset the way people say it", () => {
    expect(gmtLabel(420)).toBe("GMT+7");
    expect(gmtLabel(345)).toBe("GMT+5:45");
    expect(gmtLabel(-600)).toBe("GMT−10");
    expect(gmtLabel(0)).toBe("GMT");
  });

  it("groups zones by their offset, west to east", () => {
    const groups = groupZones(
      ["Asia/Tokyo", "Asia/Jakarta", "Asia/Bangkok", "Asia/Kathmandu", "Asia/Seoul"],
      NOON_UTC,
    );
    expect(groups.map((g) => g.offset)).toEqual([345, 420, 540]);
    expect(groups[1]?.zones).toEqual(["Asia/Bangkok", "Asia/Jakarta"]);
    expect(groups[2]?.zones).toEqual(["Asia/Seoul", "Asia/Tokyo"]);
  });

  it("follows daylight saving: Sydney is GMT+10 in June and GMT+11 in December", () => {
    expect(groupZones(["Australia/Sydney"], NOON_UTC)[0]?.offset).toBe(600);
    expect(groupZones(["Australia/Sydney"], new Date("2026-12-15T12:00:00Z"))[0]?.offset).toBe(660);
  });

  it("puts the first stop at the left, the last at the right, and finds the stop under the hand", () => {
    expect(angleOf(0, 5)).toBe(-150);
    expect(angleOf(4, 5)).toBe(150);
    expect(angleOf(2, 5)).toBe(0);
    for (let i = 0; i < 5; i++) expect(indexAtAngle(angleOf(i, 5), 5)).toBe(i);
    expect(indexAtAngle(-179, 5)).toBe(0); // past the end of the dial: the nearest stop
    expect(indexAtAngle(179, 5)).toBe(4);
    expect(indexAtAngle(10, 1)).toBe(0);
  });
});
