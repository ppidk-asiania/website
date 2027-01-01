import { describe, expect, it } from "vitest";
import { EVENT_TYPES, type PublicEvent } from "@website/domain/events";
import type { PublicAlbum } from "@website/domain/gallery";
import {
  formatEventCardDate,
  formatEventDate,
  formatEventDays,
  formatEventTimeRange,
} from "../../apps/web/src/lib/event-time";
import {
  EVENT_CATEGORIES,
  albumQuery,
  albumsHref,
  type EventQuery,
  eventQuery,
  eventsHref,
  homeEvents,
  pageOfAlbums,
  pageOfEvents,
  pastEvents,
} from "../../apps/web/src/lib/event-query";

const event = (slug: string, start: string, extra: Partial<PublicEvent> = {}): PublicEvent => ({
  id: slug,
  slug,
  title: slug,
  type: "seminar",
  startsAt: new Date(start),
  endsAt: null,
  timezone: "UTC",
  registrationClosesAt: null,
  location: null,
  chapterId: null,
  description: "",
  bannerImage: null,
  registrationUrl: null,
  schedule: [],
  speakers: [],
  sponsors: [],
  cancelledAt: null,
  cancelReason: null,
  finalAttendance: null,
  attendanceNote: null,
  recapUrl: null,
  registration: null,
  fee: null,
  ...extra,
});

const off: EventQuery = {
  category: null,
  q: null,
  ppi: null,
  time: "custom",
  from: null,
  to: null,
  page: 1,
};

describe("public events list query (/events?category&q&ppi&time&from&to&page)", () => {
  it("offers one type chip per event type the admin can choose", () => {
    expect(EVENT_CATEGORIES).toEqual(["all", ...EVENT_TYPES]);
    expect(eventQuery({ category: "festival" }).category).toBe("festival");
    expect(eventQuery({ category: "other" }).category).toBeNull();
  });

  it("accepts known categories, ISO days, time presets and positive pages; ignores the rest", () => {
    expect(eventQuery({})).toEqual({ ...off, time: "upcoming" });
    expect(
      eventQuery({
        category: "webinar",
        q: "  beasiswa ",
        ppi: "chapter-jp",
        time: "year",
        from: "2026-01-01",
        to: "2026-12-31",
        page: "3",
      }),
    ).toEqual({
      category: "webinar",
      q: "beasiswa",
      ppi: "chapter-jp",
      time: "year",
      from: "2026-01-01",
      to: "2026-12-31",
      page: 3,
    });
    expect(
      eventQuery({ category: "party", time: "decade", from: "1 Jan", to: "2026-1-1", page: "0" }),
    ).toEqual({
      ...off,
      time: "upcoming",
    });
  });

  it("preset windows keep the current year: week/month are clamped at Dec 31, year is the calendar year", () => {
    const all = [
      event("old", "2025-12-31T00:00:00Z"),
      event("jan", "2026-01-15T00:00:00Z"),
      event("dec1", "2026-12-01T00:00:00Z"),
      event("dec29", "2026-12-29T00:00:00Z"),
      event("dec31", "2026-12-31T00:00:00Z"),
      event("newYear", "2027-01-02T00:00:00Z"),
    ];
    const yearEnd = new Date("2026-12-28T00:00:00Z");
    const at = (range: "upcoming" | "week" | "month" | "year") =>
      pageOfEvents(all, { ...off, time: range }, yearEnd).items.map((e) => e.slug);

    expect(at("upcoming")).toEqual(["dec29", "dec31", "newYear"]);
    expect(at("week")).toEqual(["dec29", "dec31"]);
    expect(at("month")).toEqual(["dec29", "dec31"]);
    expect(at("year")).toEqual(["jan", "dec1", "dec29", "dec31"]);
  });

  it("an event of several days stays listed until its last day", () => {
    const all = [
      event("long", "2026-11-03T02:00:00Z", { endsAt: new Date("2026-11-05T08:00:00Z") }),
    ];
    const on = (day: string) =>
      pageOfEvents(all, { ...off, time: "upcoming" }, new Date(`${day}T03:00:00Z`)).items.length;
    expect([on("2026-11-04"), on("2026-11-05"), on("2026-11-06")]).toEqual([1, 1, 0]);
    const range = { ...off, from: "2026-11-05", to: "2026-11-30" };
    expect(pageOfEvents(all, range).items).toHaveLength(1);
  });

  it("mid-year the week and month windows behave as rolling ranges", () => {
    const all = [
      event("before", "2026-11-03T00:00:00Z"),
      event("mid", "2026-11-10T00:00:00Z"),
      event("monthEnd", "2026-11-28T00:00:00Z"),
      event("afterMonth", "2026-12-10T00:00:00Z"),
    ];
    const november = new Date("2026-11-04T00:00:00Z");
    const at = (range: "week" | "month" | "year") =>
      pageOfEvents(all, { ...off, time: range }, november).items.map((e) => e.slug);

    expect(at("week")).toEqual(["mid"]);
    expect(at("month")).toEqual(["mid", "monthEnd"]);
    expect(at("year")).toEqual(["before", "mid", "monthEnd", "afterMonth"]);
  });

  it("filters by category and an inclusive date range, then pages by 12", () => {
    const festival = event("f", "2026-10-15T00:00:00Z", { type: "festival" });
    const all = [
      event("a", "2026-10-01T00:00:00Z"),
      event("b", "2026-10-31T23:00:00Z", { type: "webinar" }),
      event("c", "2026-11-01T00:00:00Z"),
      festival,
      ...Array.from({ length: 12 }, (_, i) => event(`x${i}`, "2027-01-01T00:00:00Z")),
    ];
    const october = { ...off, from: "2026-10-01", to: "2026-10-31" };
    expect(pageOfEvents(all, october).items.map((e) => e.slug)).toEqual(["a", "b", "f"]);
    expect(pageOfEvents(all, { ...october, category: "webinar" }).items.map((e) => e.slug)).toEqual(
      ["b"],
    );
    expect(
      pageOfEvents(all, { ...october, category: "festival" }).items.map((e) => e.slug),
    ).toEqual(["f"]);
    expect(pageOfEvents(all, { ...off, page: 5 })).toMatchObject({ page: 2, pages: 2 });
  });

  it("matches the text search and the national PPI (chapter) of the event", () => {
    const all = [
      event("s", "2026-11-01T00:00:00Z", { title: "Seminar Beasiswa" }),
      event("l", "2026-11-02T00:00:00Z", { chapterId: "chapter-jp", location: "Tokyo" }),
      event("t", "2026-11-03T00:00:00Z", { location: "Singapore" }),
    ];
    const at = (patch: Partial<typeof off>) =>
      pageOfEvents(all, { ...off, ...patch }).items.map((e) => e.slug);

    expect(at({ q: "BEASISWA" })).toEqual(["s"]);
    expect(at({ ppi: "chapter-jp" })).toEqual(["l"]);
    expect(at({ ppi: "chapter-sg" })).toEqual([]);
    expect(at({ q: "x" })).toEqual([]);
  });

  it("builds links that keep the filters", () => {
    expect(eventsHref({ ...off, time: "upcoming" }, 1)).toBe("/events");
    expect(eventsHref({ ...off, time: "week", q: "beasiswa", ppi: "chapter-jp" }, 2)).toBe(
      "/events?q=beasiswa&ppi=chapter-jp&time=week&page=2",
    );
    expect(
      eventsHref(
        { ...off, time: "year", category: "webinar", from: "2026-01-01", to: "2026-12-31" },
        1,
      ),
    ).toBe("/events?category=webinar&time=year&from=2026-01-01&to=2026-12-31");
  });
});

describe("events list: local days and order", () => {
  it("uses the event's own calendar day and the organisation's today; soonest first", () => {
    const jakarta = { timezone: "Asia/Jakarta" };
    const all = [
      event("later", "2026-11-20T02:00:00Z", jakarta),
      event("tonight-utc", "2026-11-10T20:00:00Z", jakarta),
      event("ended-yesterday", "2026-11-09T12:00:00Z", jakarta),
    ];
    const morningInJakarta = new Date("2026-11-10T18:30:00Z");
    expect(
      pageOfEvents(all, { ...off, time: "upcoming" }, morningInJakarta).items.map((e) => e.slug),
    ).toEqual(["tonight-utc", "later"]);
  });
});

describe("gallery period", () => {
  it("an empty period (the 'any date range' option) filters nothing", () => {
    expect(albumQuery({ time: "", q: "kongres" }).time).toBeNull();
    expect(albumQuery({ time: "year" }).time).toBe("year");
  });

  it("filters albums by the national PPI (chapter) of their event and keeps it in links", () => {
    const album = (slug: string, eventId: string): PublicAlbum => ({
      slug,
      eventId,
      eventTitle: slug,
      eventType: "seminar",
      eventStartsAt: new Date("2026-11-01T00:00:00Z"),
      eventTimezone: "UTC",
      eventLocation: "Tokyo",
      eventDescription: null,
      cover: null,
      images: [],
      photoCount: 0,
      albumUrl: "",
      updatedAt: new Date("2026-11-02T00:00:00Z"),
    });
    const albums = [album("jp", "e1"), album("region", "e2"), album("gone", "e3")];
    const chapterOf = new Map([
      ["e1", "chapter-jp"],
      ["e2", null],
    ]);
    const at = (params: Record<string, string>) =>
      pageOfAlbums(albums, albumQuery(params), chapterOf).items.map((a) => a.slug);

    expect(albumQuery({ ppi: " chapter-jp " }).ppi).toBe("chapter-jp");
    expect(at({ ppi: "chapter-jp" })).toEqual(["jp"]);
    expect(at({})).toEqual(["jp", "region", "gone"]);
    expect(albumsHref({ ...albumQuery({ ppi: "chapter-jp", q: "x" }) }, 2)).toBe(
      "/gallery?q=x&ppi=chapter-jp&page=2",
    );
  });
});

describe("event time on the event page", () => {
  it("names the time zone the times are shown in", () => {
    const start = new Date("2026-11-20T10:00:00Z");
    const end = new Date("2026-11-20T12:00:00Z");
    expect(formatEventTimeRange(start, end, "Asia/Tokyo")).toBe("7:00 PM - 9:00 PM (GMT+9)");
    expect(formatEventTimeRange(start, null, "Asia/Jakarta")).toBe("5:00 PM (GMT+7)");
  });

  it("writes dates and times the Indonesian way for the Indonesian site", () => {
    const at = (iso: string) => new Date(iso);
    const start = at("2026-08-17T10:00:00Z");
    expect(formatEventDate(start, "Asia/Jakarta", "id-ID")).toBe("17 Agustus 2026");
    expect(formatEventDays(start, null, "Asia/Jakarta", "id-ID")).toBe("17 Agustus 2026");
    const end = new Date(start.getTime() + 2 * 86_400_000);
    expect(formatEventDays(start, end, "Asia/Jakarta", "id-ID")).toMatch(/^17\D+19 Agustus 2026$/);
    expect(formatEventTimeRange(start, at("2026-08-17T12:00:00Z"), "Asia/Jakarta", "id-ID")).toBe(
      "17.00 - 19.00 (WIB)",
    );
    expect(formatEventCardDate(start, null, "Asia/Jakarta", "id-ID")).toBe(
      "Sen, 17 Agu pukul 17.00",
    );
    expect(formatEventCardDate(start, at("2026-08-20T12:00:00Z"), "Asia/Jakarta", "id-ID")).toBe(
      "17 - 20 Agu",
    );
    expect(formatEventCardDate(start, at("2026-09-02T12:00:00Z"), "Asia/Jakarta", "id-ID")).toBe(
      "17 Agu - 2 Sep",
    );
  });
});

describe("home page past events", () => {
  const now = new Date("2026-11-30T00:00:00Z");

  it("lists finished, non-cancelled events newest first, at most 5", () => {
    const all = [
      event("upcoming", "2026-12-05T00:00:00Z"),
      event("ongoing", "2026-11-29T00:00:00Z", { endsAt: new Date("2026-12-01T00:00:00Z") }),
      event("old", "2026-01-10T00:00:00Z"),
      event("recent", "2026-11-20T00:00:00Z"),
      event("cancelled", "2026-11-10T00:00:00Z", { cancelledAt: new Date("2026-11-01T00:00:00Z") }),
    ];
    expect(pastEvents(all, now).map((e) => e.slug)).toEqual(["recent", "old"]);

    const many = Array.from({ length: 12 }, (_, i) =>
      event(`e${i}`, `2026-10-${10 + i}T00:00:00Z`),
    );
    const shown = pastEvents(many, now).map((e) => e.slug);
    expect(shown).toHaveLength(5);
    expect(shown[0]).toBe("e11");
  });

  it("with no finished event the row shows the coming ones, soonest first, and never a cancelled one", () => {
    const all = [
      event("later", "2026-12-20T00:00:00Z"),
      event("ongoing", "2026-11-29T00:00:00Z", { endsAt: new Date("2026-12-01T00:00:00Z") }),
      event("soon", "2026-12-05T00:00:00Z"),
      event("cancelled", "2026-12-06T00:00:00Z", { cancelledAt: new Date("2026-11-01T00:00:00Z") }),
    ];
    expect(homeEvents(all, now)).toMatchObject({ kind: "upcoming" });
    expect(homeEvents(all, now).items.map((e) => e.slug)).toEqual(["ongoing", "soon", "later"]);
    expect(homeEvents([...all, event("done", "2026-01-10T00:00:00Z")], now)).toMatchObject({
      kind: "past",
      items: [{ slug: "done" }],
    });
    expect(homeEvents([], now)).toEqual({ kind: "upcoming", items: [] });
  });

  it("card date: a range for multi-day events, weekday and time for one-day events", () => {
    const at = (start: string, end: string | null, zone = "UTC") =>
      formatEventCardDate(new Date(start), end ? new Date(end) : null, zone);
    expect(at("2026-07-24T00:00:00Z", "2026-07-31T00:00:00Z")).toBe("Jul 24 - 31");
    expect(at("2026-04-28T00:00:00Z", "2026-05-02T00:00:00Z")).toBe("Apr 28 - May 2");
    expect(at("2026-06-16T13:00:00Z", null)).toBe("Tue, Jun 16 at 1:00 PM");
    expect(at("2026-06-16T13:00:00Z", "2026-06-16T15:00:00Z")).toBe("Tue, Jun 16 at 1:00 PM");
    expect(at("2026-06-16T23:00:00Z", null, "Asia/Jakarta")).toBe("Wed, Jun 17 at 6:00 AM");
  });
});
