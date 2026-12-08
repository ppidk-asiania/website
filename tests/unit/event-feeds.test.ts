import { describe, expect, it } from "vitest";
import { parseIcsFeed, parseNextEventsPage } from "../../apps/admin/src/server/event-feeds";

const now = new Date("2026-12-03T00:00:00Z");
const chapter = {
  eventsFeedUrl: "https://ppi.example/events",
  timezone: "Asia/Shanghai",
  website: "https://ppi.example",
};

const ics = (...events: string[][]) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Google Inc//Google Calendar 70.9054//EN",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Shanghai",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0800",
    "TZOFFSETTO:+0800",
    "TZNAME:CST",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VTIMEZONE",
    "TZID:China Standard Time",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0800",
    "TZOFFSETTO:+0800",
    "DTSTART:16010101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...events.flatMap((lines) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"]),
    "END:VCALENDAR",
  ].join("\r\n");

describe("calendar (.ics) feeds of national PPIs", () => {
  it("reads an event in a zone the feed defines, unescaping text and stripping HTML", () => {
    const [event] = parseIcsFeed(
      ics([
        "UID:a@google.com",
        "DTSTART;TZID=Asia/Shanghai:20261210T190000",
        "DTEND;TZID=Asia/Shanghai:20261210T210000",
        "SUMMARY:Webinar\\, Beasiswa",
        "LOCATION:Zoom",
        "DESCRIPTION:Line1\\n<b>Line2</b>  <a href='x'>daftar</a>",
        "CATEGORIES:Webinar",
      ]),
      chapter,
      now,
    );
    expect(event).toEqual({
      id: "a@google.com",
      title: "Webinar, Beasiswa",
      type: "webinar",
      startsAt: new Date("2026-12-10T11:00:00Z"),
      endsAt: new Date("2026-12-10T13:00:00Z"),
      timezone: "Asia/Shanghai",
      location: "Zoom",
      description: "Line1 Line2 daftar",
      url: "https://ppi.example",
    });
  });

  it("never reads a time on the server's clock: unknown zones, floating times and all-day dates", () => {
    const events = parseIcsFeed(
      ics(
        ["UID:tokyo", "DTSTART;TZID=Asia/Tokyo:20261211T190000", "SUMMARY:Tokyo (no VTIMEZONE)"],
        ["UID:floating", "DTSTART:20261212T090000", "SUMMARY:Floating"],
        ["UID:allday", "DTSTART;VALUE=DATE:20261220", "SUMMARY:All day"],
        ["UID:windows", "DTSTART;TZID=China Standard Time:20261221T080000", "SUMMARY:Outlook"],
        ["UID:utc", "DTSTART:20261222T020000Z", "SUMMARY:UTC"],
      ),
      chapter,
      now,
    );
    expect(events.map((e) => [e.id, e.startsAt.toISOString(), e.timezone])).toEqual([
      ["tokyo", "2026-12-11T10:00:00.000Z", "Asia/Tokyo"],
      ["floating", "2026-12-12T01:00:00.000Z", "Asia/Shanghai"],
      ["allday", "2026-12-19T16:00:00.000Z", "Asia/Shanghai"],
      ["windows", "2026-12-21T00:00:00.000Z", "Asia/Shanghai"],
      ["utc", "2026-12-22T02:00:00.000Z", "Asia/Shanghai"],
    ]);
  });

  it("expands repeating events with their moved occurrences, within a year either side", () => {
    const events = parseIcsFeed(
      ics(
        ["UID:weekly", "DTSTART:20261201T020000Z", "RRULE:FREQ=WEEKLY;COUNT=3", "SUMMARY:Weekly"],
        [
          "UID:weekly",
          "RECURRENCE-ID:20261208T020000Z",
          "DTSTART:20261208T050000Z",
          "SUMMARY:Weekly (moved)",
        ],
        ["UID:daily", "DTSTART:20261101T020000Z", "RRULE:FREQ=DAILY", "SUMMARY:Daily forever"],
      ),
      chapter,
      now,
    );
    expect(
      events.filter((e) => e.id.startsWith("weekly")).map((e) => [e.id, e.title, e.startsAt]),
    ).toEqual([
      ["weekly@2026-12-01T02:00:00.000Z", "Weekly", new Date("2026-12-01T02:00:00Z")],
      ["weekly@2026-12-08T02:00:00.000Z", "Weekly (moved)", new Date("2026-12-08T05:00:00Z")],
      ["weekly@2026-12-15T02:00:00.000Z", "Weekly", new Date("2026-12-15T02:00:00Z")],
    ]);
    const daily = events.filter((e) => e.id.startsWith("daily"));
    expect(daily.length).toBeGreaterThan(0);
    expect(daily.length).toBeLessThanOrEqual(60);
  });

  it("keeps a safe link, skips cancelled, untitled and far-away events", () => {
    const events = parseIcsFeed(
      ics(
        ["UID:link", "DTSTART:20261210T020000Z", "SUMMARY:Linked", "URL:https://ppi.example/e/1"],
        ["UID:bad-link", "DTSTART:20261210T020000Z", "SUMMARY:Bad", "URL:javascript:alert(1)"],
        ["UID:cancelled", "DTSTART:20261210T020000Z", "SUMMARY:Off", "STATUS:CANCELLED"],
        ["UID:untitled", "DTSTART:20261210T020000Z"],
        ["UID:old", "DTSTART:20240110T020000Z", "SUMMARY:Old"],
        ["UID:far", "DTSTART:20290110T020000Z", "SUMMARY:Far"],
      ),
      { ...chapter, website: null },
      now,
    );
    expect(events.map((e) => [e.id, e.url])).toEqual([
      ["link", "https://ppi.example/e/1"],
      ["bad-link", null],
    ]);
  });

  it("refuses something that is not a calendar", () => {
    expect(() => parseIcsFeed("<html>not a calendar</html>", chapter, now)).toThrow();
  });
});

/** A Next.js page as the PPIT site serves it: the page data is split over several `self.__next_f.push` scripts. */
function nextPage(events: unknown[]): string {
  const payload = `0:["$","div",null,{}]\n10:["$","$L1c",null,{"events":${JSON.stringify(events)},"note":"[not] the end"}]\n`;
  const half = Math.floor(payload.length / 2);
  const push = (chunk: string) =>
    `<script>self.__next_f.push([1,${JSON.stringify(chunk)}])</script>`;
  return `<html><body><h1>Events</h1>${push(payload.slice(0, half))}${push(payload.slice(half))}</body></html>`;
}

const raw = (extra: Record<string, unknown> = {}) => ({
  id: "abc123",
  urlSlug: "culture-campaign",
  title: 'Culture "Campaign" [2026]',
  description: "Wear batik on Pancasila Day.",
  eventType: "webinar",
  dateTime: "2026-06-01T01:00:00.000Z",
  location: "Nanjing",
  imageUrl: "https://firebasestorage.googleapis.com/x.webp",
  registrationLink: "$undefined",
  ...extra,
});

describe("PPI Tiongkok events page (site reader)", () => {
  it("reads the events the page embeds and links each to its page on that site", () => {
    expect(parseNextEventsPage(nextPage([raw()]), chapter, now)).toEqual([
      {
        id: "abc123",
        title: 'Culture "Campaign" [2026]',
        type: "webinar",
        startsAt: new Date("2026-06-01T01:00:00.000Z"),
        endsAt: null,
        timezone: "Asia/Shanghai",
        location: "Nanjing",
        description: "Wear batik on Pancasila Day.",
        url: "https://ppi.example/events/culture-campaign",
      },
    ]);
  });

  it("maps the site's types, falls back to the id, drops missing texts and skips broken items", () => {
    const items = parseNextEventsPage(
      nextPage([
        raw({
          eventType: "meetup",
          urlSlug: "$undefined",
          location: "$undefined",
          description: "$1d",
        }),
        raw({ id: "other", eventType: "other" }),
        raw({ id: "no-date", dateTime: "soon" }),
        raw({ id: "no-title", title: "" }),
        "not an event",
      ]),
      chapter,
      now,
    );
    expect(items.map((e) => [e.id, e.type, e.location, e.description, e.url])).toEqual([
      ["abc123", "general", null, "", "https://ppi.example/events/abc123"],
      ["other", "general", "Nanjing", "Wear batik on Pancasila Day.", expect.any(String)],
    ]);
  });

  it("never lets a slug leave the site's events path", () => {
    const [item] = parseNextEventsPage(
      nextPage([raw({ urlSlug: "../../evil.example/x?y" })]),
      chapter,
      now,
    );
    expect(item?.url).toBe("https://ppi.example/events/..%2F..%2Fevil.example%2Fx%3Fy");
  });

  it("fails loudly when the page no longer carries event data", () => {
    expect(() => parseNextEventsPage("<html>redesigned</html>", chapter, now)).toThrow(
      /no event data/,
    );
    expect(parseNextEventsPage(nextPage([]), chapter, now)).toEqual([]);
  });
});
