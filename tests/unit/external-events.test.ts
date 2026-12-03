import { describe, expect, it } from "vitest";
import { eventQuery, pageOfEvents } from "../../apps/web/src/lib/event-query";
import {
  EVENT_SOURCES,
  fetchSourceEvents,
  parseNextEventsPage,
  type EventSource,
} from "../../apps/web/src/server/external-events";

const PAGE = "https://ppi.example/events";
const source: EventSource = {
  id: "test",
  name: "PPI Test",
  pageUrl: PAGE,
  timezone: "Asia/Shanghai",
  countryCode: "CN",
  parse: parseNextEventsPage,
};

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

describe("events from other PPI websites", () => {
  it("turns each embedded event into an event of our own list that links to its page on that site", () => {
    expect(parseNextEventsPage(nextPage([raw()]), source)).toEqual([
      expect.objectContaining({
        id: "test:abc123",
        slug: "test:abc123",
        title: 'Culture "Campaign" [2026]',
        type: "webinar",
        startsAt: new Date("2026-06-01T01:00:00.000Z"),
        endsAt: null,
        timezone: "Asia/Shanghai",
        location: "Nanjing",
        description: "Wear batik on Pancasila Day.",
        bannerImage: null,
        cancelledAt: null,
        url: "https://ppi.example/events/culture-campaign",
      }),
    ]);
  });

  it("maps the site's event types onto ours", () => {
    const types = parseNextEventsPage(
      nextPage(
        ["conference", "workshop", "meetup", "other"].map((t) => raw({ id: t, eventType: t })),
      ),
      source,
    ).map((e) => e.type);
    expect(types).toEqual(["conference", "workshop", "meeting", "general"]);
  });

  it("falls back to the id without a slug, drops missing texts and skips broken items", () => {
    const items = parseNextEventsPage(
      nextPage([
        raw({ urlSlug: "$undefined", location: "$undefined", description: "$1d" }),
        raw({ id: "no-date", dateTime: "soon" }),
        raw({ id: "no-title", title: "" }),
        "not an event",
      ]),
      source,
    );
    expect(items).toEqual([
      expect.objectContaining({
        location: null,
        description: "",
        url: "https://ppi.example/events/abc123",
      }),
    ]);
  });

  it("never lets a slug leave the source's events path", () => {
    const [item] = parseNextEventsPage(
      nextPage([raw({ urlSlug: "../../evil.example/x?y" })]),
      source,
    );
    expect(item?.url).toBe("https://ppi.example/events/..%2F..%2Fevil.example%2Fx%3Fy");
  });

  it("fails loudly when the page no longer carries event data", () => {
    expect(() => parseNextEventsPage("<html>redesigned</html>", source)).toThrow(/no event data/);
    expect(parseNextEventsPage(nextPage([]), source)).toEqual([]);
  });

  it("is searched, filtered and paged together with our own events", () => {
    const items = parseNextEventsPage(
      nextPage([
        raw({ id: "a", title: "PPIT Webinar", dateTime: "2026-12-10T02:00:00.000Z" }),
        raw({
          id: "b",
          title: "PPIT Meetup",
          eventType: "meetup",
          dateTime: "2026-12-20T02:00:00.000Z",
        }),
      ]),
      source,
    );
    const now = new Date("2026-12-03T00:00:00.000Z");
    const page = (params: Record<string, string>) =>
      pageOfEvents(items, eventQuery(params), now).items.map((e) => e.url);
    expect(page({ category: "webinar" })).toEqual(["https://ppi.example/events/culture-campaign"]);
    expect(page({ q: "meetup" })).toHaveLength(1);
  });

  const serve = (body: string, status = 200) =>
    (() => Promise.resolve(new Response(body, { status }))) as typeof fetch;

  it("fetches a source's page and returns its events", async () => {
    const items = await fetchSourceEvents(source, serve(nextPage([raw()])));
    expect(items.map((e) => e.id)).toEqual(["test:abc123"]);
  });

  it("throws on a failed or oversized response so the caller can log it and show nothing", async () => {
    await expect(fetchSourceEvents(source, serve("down", 503))).rejects.toThrow(/HTTP 503/);
    await expect(fetchSourceEvents(source, serve("x".repeat(3_000_001)))).rejects.toThrow(
      /too large/,
    );
    await expect(
      fetchSourceEvents(source, () => Promise.reject(new Error("offline"))),
    ).rejects.toThrow(/offline/);
  });

  it("has unique source ids, https pages and upper-case country codes like the chapters", () => {
    expect(new Set(EVENT_SOURCES.map((s) => s.id)).size).toBe(EVENT_SOURCES.length);
    for (const s of EVENT_SOURCES) {
      expect(new URL(s.pageUrl).protocol).toBe("https:");
      expect(s.countryCode).toMatch(/^[A-Z]{2}$/);
    }
  });
});
