import { beforeEach, describe, expect, it } from "vitest";
import { createSqlEventFeedReader, createSqlEventFeedStore } from "@website/db/sql";
import type { Chapter } from "@website/domain/organizations";
import { createEventFeedImport } from "../../apps/admin/src/server/event-feeds";
import { fakeDb } from "../support/fake-db";

type Db = Parameters<typeof createSqlEventFeedStore>[0];

const chapter = (id: string, extra: Partial<Chapter> = {}) =>
  ({
    id,
    name: `PPI ${id}`,
    active: true,
    timezone: "Asia/Tokyo",
    website: `https://${id}.example`,
    eventsFeedUrl: `https://${id}.example/calendar.ics`,
    eventsFeedType: "ics",
    deletedAt: null,
    ...extra,
  }) as Chapter;

const calendar = (title: string) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:e1",
    "DTSTART:20261210T020000Z",
    `SUMMARY:${title}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

let fake: ReturnType<typeof fakeDb>;
let now = new Date("2026-12-03T00:00:00Z");
let chapters: Chapter[] = [];
let answers: Record<string, () => Promise<Response>> = {};
const asked: Array<{ url: string; init: RequestInit | undefined }> = [];

const fetchImpl = ((url: string, init?: RequestInit) => {
  asked.push({ url, init });
  const answer = answers[url];
  return answer ? answer() : Promise.reject(new Error("unknown host"));
}) as typeof fetch;

const run = () =>
  createEventFeedImport({
    chapters: () => Promise.resolve(chapters),
    feeds: createSqlEventFeedStore(fake.db as unknown as Db),
    fetchImpl,
    now: () => now,
  })();
const stored = () => createSqlEventFeedReader(fake.db as unknown as Db).list();
const ok = (body: string) => () => Promise.resolve(new Response(body, { status: 200 }));

beforeEach(() => {
  fake = fakeDb();
  now = new Date("2026-12-03T00:00:00Z");
  asked.length = 0;
  chapters = [
    chapter("jp"),
    chapter("kr", { eventsFeedUrl: null }),
    chapter("sg", { active: false }),
  ];
  answers = { "https://jp.example/calendar.ics": ok(calendar("Simposium")) };
});

describe("scheduled import of national PPI events (cron job event-feeds)", () => {
  it("stores each active PPI's events with the time of the sync; PPIs without a feed are skipped", async () => {
    expect(await run()).toEqual({ feeds: 1, failed: 0, events: 1, removed: 0 });
    expect(asked.map((a) => a.url)).toEqual(["https://jp.example/calendar.ics"]);
    // No redirects (a public address must not lead to an internal one) and a timeout.
    expect(asked[0]?.init?.redirect).toBe("error");
    expect(asked[0]?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(await stored()).toEqual([
      {
        chapterId: "jp",
        events: [
          expect.objectContaining({
            id: "e1",
            title: "Simposium",
            startsAt: new Date("2026-12-10T02:00:00Z"),
            url: "https://jp.example",
          }),
        ],
        syncedAt: now,
        attemptedAt: now,
        error: null,
      },
    ]);
  });

  it("keeps the last good copy when a feed fails, and says why", async () => {
    await run();
    const firstSync = now;
    now = new Date("2026-12-03T01:00:00Z");
    answers["https://jp.example/calendar.ics"] = () =>
      Promise.resolve(new Response("down", { status: 503 }));
    expect(await run()).toMatchObject({ feeds: 1, failed: 1, events: 0 });
    expect(await stored()).toEqual([
      expect.objectContaining({
        events: [expect.objectContaining({ title: "Simposium" })],
        syncedAt: firstSync,
        attemptedAt: now,
        error: "HTTP 503",
      }),
    ]);

    answers["https://jp.example/calendar.ics"] = () => Promise.reject(new Error("fetch failed"));
    await run();
    expect((await stored())[0]?.error).toBe("fetch failed");

    answers["https://jp.example/calendar.ics"] = ok(calendar("Simposium 2"));
    await run();
    expect(await stored()).toEqual([
      expect.objectContaining({
        events: [expect.objectContaining({ title: "Simposium 2" })],
        error: null,
      }),
    ]);
  });

  it("a first sync that fails stores no events; one PPI failing never stops the others", async () => {
    chapters = [chapter("jp"), chapter("cn", { eventsFeedUrl: "https://cn.example/calendar.ics" })];
    answers["https://cn.example/calendar.ics"] = ok("<html>not a calendar</html>");
    expect(await run()).toMatchObject({ feeds: 2, failed: 1, events: 1 });
    const byChapter = new Map((await stored()).map((f) => [f.chapterId, f]));
    expect(byChapter.get("jp")).toMatchObject({ error: null });
    expect(byChapter.get("cn")).toMatchObject({ events: [], syncedAt: null });
    expect(byChapter.get("cn")?.error).toEqual(expect.any(String));
  });

  it("removes the events of a PPI whose feed was cleared, or that was deactivated or deleted", async () => {
    await run();
    chapters = [chapter("jp", { eventsFeedUrl: null })];
    expect(await run()).toEqual({ feeds: 0, failed: 0, events: 0, removed: 1 });
    expect(await stored()).toEqual([]);
  });

  it("never fetches an address that is not a public https host; refuses huge answers", async () => {
    chapters = [chapter("jp", { eventsFeedUrl: "https://127.0.0.1/calendar.ics" })];
    await run();
    expect(asked).toEqual([]);
    expect((await stored())[0]?.error).toBe("feed address not allowed");

    chapters = [chapter("jp")];
    answers["https://jp.example/calendar.ics"] = ok("x".repeat(3_000_001));
    await run();
    expect((await stored())[0]?.error).toBe("feed too large");
  });
});
