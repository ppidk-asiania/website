import "server-only";
import ICAL from "ical.js";
import { z } from "zod";
import type { SqlEventFeedStore } from "@website/db/sql";
import { EVENT_TYPES, type EventType, type ImportedEvent } from "@website/domain/events";
import { TimezoneSchema } from "@website/domain/members";
import {
  isFetchableFeedUrl,
  type Chapter,
  type EventFeedType,
} from "@website/domain/organizations";
import { wallTimeToUtc } from "@website/domain/shared";

/** What a reader needs of the PPI: its feed address, time zone and website (the fallback link). */
type FeedChapter = Pick<Chapter, "eventsFeedUrl" | "timezone" | "website">;
type FeedReader = (body: string, chapter: FeedChapter, now: Date) => ImportedEvent[];

const YEAR_MS = 365 * 86_400_000;
const MAX_BODY_CHARS = 3_000_000;
const MAX_EVENTS = 300;
const MAX_PER_SERIES = 60;
const TIMEOUT_MS = 10_000;

/** Only events from a year ago to a year ahead are kept. */
const inWindow = (at: Date, now: Date) => Math.abs(at.getTime() - now.getTime()) <= YEAR_MS;

const httpLink = (value: unknown): string | null =>
  typeof value === "string" && /^https?:\/\/\S+$/i.test(value.trim()) ? value.trim() : null;

const clean = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

function eventType(value: unknown): EventType {
  const name = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (name === "meetup") return "meeting";
  return EVENT_TYPES.find((t) => t === name) ?? "general";
}

const isIanaZone = (zone: unknown): zone is string =>
  typeof zone === "string" && TimezoneSchema.safeParse(zone).success;

/**
 * The instant of a calendar time and the zone to show it in. ical.js reads a time whose zone the
 * feed does not define (and an all-day date) on the server's clock, so those are read as wall
 * time in the TZID's IANA zone, else in the PPI's zone.
 */
function instant(
  time: ICAL.Time,
  tzidParam: unknown,
  fallbackZone: string,
): { at: Date; zone: string } {
  const tzid = time.zone?.tzid;
  if (!time.isDate && tzid === "UTC") return { at: time.toJSDate(), zone: fallbackZone };
  if (!time.isDate && tzid && tzid !== "floating") {
    return { at: time.toJSDate(), zone: isIanaZone(tzid) ? tzid : fallbackZone };
  }
  const zone = isIanaZone(tzidParam) ? tzidParam : fallbackZone;
  const pad = (n: number) => String(n).padStart(2, "0");
  const wall = `${time.year}-${pad(time.month)}-${pad(time.day)}T${pad(time.hour)}:${pad(time.minute)}`;
  return { at: wallTimeToUtc(wall, zone) as Date, zone };
}

/** A calendar feed (.ics): Google Calendar, Outlook and the like. */
export const parseIcsFeed: FeedReader = (body, chapter, now) => {
  const calendar = new ICAL.Component(ICAL.parse(body) as unknown[]);
  if (calendar.name !== "vcalendar") throw new Error("not a calendar");
  for (const zone of calendar.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(zone);
  }
  const all = calendar.getAllSubcomponents("vevent").map((v) => new ICAL.Event(v));
  const series = all.filter((e) => !e.isRecurrenceException());
  for (const moved of all.filter((e) => e.isRecurrenceException())) {
    series.find((e) => e.uid === moved.uid)?.relateException(moved);
  }

  const events: ImportedEvent[] = [];
  const add = (item: ICAL.Event, id: string, start: ICAL.Time, end: ICAL.Time | null) => {
    const title = clean(item.summary, 300);
    if (!title || item.component.getFirstPropertyValue("status") === "CANCELLED") return;
    const tzid = (name: string) => item.component.getFirstProperty(name)?.getParameter("tzid");
    const { at, zone } = instant(start, tzid("dtstart"), chapter.timezone);
    if (!inWindow(at, now)) return;
    const category = item.component.getFirstProperty("categories")?.getFirstValue();
    events.push({
      id,
      title,
      type: eventType(category),
      startsAt: at,
      endsAt: end ? instant(end, tzid("dtend"), chapter.timezone).at : null,
      timezone: zone,
      location: clean(item.location, 300) || null,
      description: clean(item.description, 1000),
      url: httpLink(item.component.getFirstPropertyValue("url")) ?? chapter.website,
    });
  };

  for (const event of series) {
    if (!event.isRecurring()) {
      const end = event.component.hasProperty("dtend") ? event.endDate : null;
      add(event, event.uid, event.startDate, end);
      continue;
    }
    const from = new Date(now.getTime() - YEAR_MS);
    const until = new Date(now.getTime() + YEAR_MS);
    const occurrences = event.iterator();
    let count = 0;
    for (let next = occurrences.next(); next && count < MAX_PER_SERIES; next = occurrences.next()) {
      const at = next.toJSDate();
      if (at > until) break;
      if (at < from) continue;
      const details = event.getOccurrenceDetails(next);
      add(details.item, `${event.uid}@${at.toISOString()}`, details.startDate, details.endDate);
      count++;
    }
  }
  return events;
};

const RawPageEvent = z.object({
  id: z.string().min(1),
  urlSlug: z.string().optional(),
  title: z.string().trim().min(1).max(300),
  description: z.string().optional(),
  eventType: z.string().optional(),
  dateTime: z.iso.datetime({ offset: true }),
  location: z.string().max(300).optional(),
});

/** Next.js marks a missing value as "$undefined" and a long text as a "$1d"-style reference. */
const present = (value: string | undefined) => (value && !value.startsWith("$") ? value : null);

/** Finds the JSON array that starts at `start`, skipping brackets inside strings. */
function arrayAt(text: string, start: number): string {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "[") depth++;
    else if (c === "]" && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error("event data is cut off");
}

/**
 * The PPI Tiongkok events page, which has no feed: reads the `events` list its Next.js page
 * embeds in `self.__next_f.push` scripts, and links each to `<origin>/events/<slug or id>`.
 * shortcut: tied to that site's page data; ask PPIT for an .ics feed and switch the type.
 */
export const parseNextEventsPage: FeedReader = (html, chapter, now) => {
  const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map((m) => JSON.parse(m[1] ?? '""') as string)
    .join("");
  const key = data.indexOf('"events":[');
  if (key < 0) throw new Error("no event data on the page");
  const list: unknown = JSON.parse(arrayAt(data, data.indexOf("[", key)));
  const origin = new URL(chapter.eventsFeedUrl ?? "").origin;
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    const parsed = RawPageEvent.safeParse(item);
    if (!parsed.success) return [];
    const e = parsed.data;
    const startsAt = new Date(e.dateTime);
    if (!inWindow(startsAt, now)) return [];
    return [
      {
        id: e.id,
        title: e.title,
        type: eventType(e.eventType),
        startsAt,
        endsAt: null,
        timezone: chapter.timezone,
        location: present(e.location),
        description: clean(present(e.description), 1000),
        url: `${origin}/events/${encodeURIComponent(present(e.urlSlug) ?? e.id)}`,
      },
    ];
  });
};

const READERS: Readonly<Record<EventFeedType, FeedReader>> = {
  ics: parseIcsFeed,
  "next-page": parseNextEventsPage,
};

export interface EventFeedDeps {
  readonly chapters: () => Promise<readonly Chapter[]>;
  readonly feeds: Pick<SqlEventFeedStore, "list" | "saved" | "failed" | "remove">;
  readonly fetchImpl: typeof fetch;
  readonly now: () => Date;
}

/**
 * Cron job `event-feeds` (daily): reads the feed of every active PPI that has one and stores its
 * events; a failing feed keeps its last good events and records why. PPIs whose feed was cleared,
 * or that were deactivated or deleted, lose their imported events.
 */
export function createEventFeedImport(deps: EventFeedDeps) {
  const read = async (chapter: Chapter, now: Date): Promise<ImportedEvent[]> => {
    const url = chapter.eventsFeedUrl ?? "";
    if (!isFetchableFeedUrl(url)) throw new Error("feed address not allowed");
    // No redirects: a public address must not lead the server to an internal one.
    const response = await deps.fetchImpl(url, {
      headers: { accept: chapter.eventsFeedType === "ics" ? "text/calendar" : "text/html" },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.text();
    if (body.length > MAX_BODY_CHARS) throw new Error("feed too large");
    return READERS[chapter.eventsFeedType](body, chapter, now).slice(0, MAX_EVENTS);
  };

  return async () => {
    const now = deps.now();
    const chapters = (await deps.chapters()).filter(
      (c) => c.active && c.deletedAt === null && c.eventsFeedUrl,
    );
    const wanted = new Set(chapters.map((c) => c.id));
    const stale = (await deps.feeds.list()).filter((f) => !wanted.has(f.chapterId));
    for (const feed of stale) await deps.feeds.remove(feed.chapterId);
    const counts = await Promise.all(
      chapters.map(async (chapter) => {
        try {
          const events = await read(chapter, now);
          await deps.feeds.saved(chapter.id, events, now);
          return events.length;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await deps.feeds.failed(chapter.id, message.slice(0, 200), now);
          return null;
        }
      }),
    );
    return {
      feeds: chapters.length,
      failed: counts.filter((n) => n === null).length,
      events: counts.reduce<number>((sum, n) => sum + (n ?? 0), 0),
      removed: stale.length,
    };
  };
}
