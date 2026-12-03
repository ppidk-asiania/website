import "server-only";
import { z } from "zod";
import { EVENT_TYPES, type EventType, type PublicEvent } from "@website/domain/events";

/** An event of another PPI website, listed among our own; its card links to `url` on that site. */
export interface ExternalEvent extends PublicEvent {
  readonly url: string;
}

export interface EventSource {
  /** Stable key: prefix of the listed ids, part of the cache key and the log line. */
  readonly id: string;
  readonly name: string;
  /** The public page the events are read from. */
  readonly pageUrl: string;
  /** Time zone the source's dates are shown and filtered in. */
  readonly timezone: string;
  /** Country of the national PPI: its events are listed under the chapter with this code. */
  readonly countryCode: string;
  readonly parse: (body: string, source: EventSource) => ExternalEvent[];
}

const MAX_BODY_CHARS = 3_000_000;

const RawEvent = z.object({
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

function eventType(value: string | undefined): EventType {
  if (value === "meetup") return "meeting";
  return EVENT_TYPES.find((t) => t === value) ?? "general";
}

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
 * Reads the `events` list a Next.js page embeds in its `self.__next_f.push` scripts (the PPI
 * Tiongkok site) and links each event to `<origin>/events/<slug or id>`.
 */
export function parseNextEventsPage(html: string, source: EventSource): ExternalEvent[] {
  const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map((m) => JSON.parse(m[1] ?? '""') as string)
    .join("");
  const key = data.indexOf('"events":[');
  if (key < 0) throw new Error("no event data on the page");
  const list: unknown = JSON.parse(arrayAt(data, data.indexOf("[", key)));
  const origin = new URL(source.pageUrl).origin;
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    const parsed = RawEvent.safeParse(item);
    if (!parsed.success) return [];
    const e = parsed.data;
    const id = `${source.id}:${e.id}`;
    return [
      {
        id,
        slug: id,
        title: e.title,
        type: eventType(e.eventType),
        startsAt: new Date(e.dateTime),
        endsAt: null,
        timezone: source.timezone,
        registrationClosesAt: null,
        location: present(e.location),
        chapterId: null,
        description: present(e.description) ?? "",
        // No images: the site's storage may be blocked for readers in China.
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
        url: `${origin}/events/${encodeURIComponent(present(e.urlSlug) ?? e.id)}`,
      },
    ];
  });
}

/** To add a PPI website: add a row; a site with another page format also needs its own `parse`. */
export const EVENT_SOURCES: readonly EventSource[] = [
  {
    id: "ppitiongkok",
    name: "PPI Tiongkok",
    pageUrl: "https://www.ppitiongkok.com/events",
    timezone: "Asia/Shanghai",
    countryCode: "CN",
    parse: parseNextEventsPage,
  },
];

/** One source's events. Throws on any failure; the caller logs it and lists none of them. */
export async function fetchSourceEvents(
  source: EventSource,
  fetchImpl: typeof fetch,
): Promise<ExternalEvent[]> {
  const response = await fetchImpl(source.pageUrl, {
    headers: { accept: "text/html" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.text();
  if (body.length > MAX_BODY_CHARS) throw new Error("page too large");
  return source.parse(body, source);
}
