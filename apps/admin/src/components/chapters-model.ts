import type { FeaturedImage } from "@website/domain/content";
import {
  chapterRegion,
  type Chapter,
  type ChapterRegion,
  type ChapterRisk,
  type EventFeedType,
  type SocialLink,
} from "@website/domain/organizations";
import { formatUtc } from "./format";

/** The last import of a PPI's feed (`EventFeedState` of the `eventFeeds` store). */
interface FeedRun {
  readonly events: readonly unknown[];
  readonly syncedAt: Date | null;
  readonly attemptedAt: Date;
  readonly error: string | null;
}

export interface ChapterItem {
  id: string;
  version: number;
  name: string;
  slug: string;
  countryCode: string;
  region: ChapterRegion;
  country: string;
  timezone: string;
  utcOffset: string;
  active: boolean;
  logo: FeaturedImage | null;
  contactName: string;
  contactPublic: string;
  description: string;
  role: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  instagram: string | null;
  facebook: string | null;
  x: string | null;
  youtube: string | null;
  linkedin: string | null;
  socials: SocialLink[];
  scenery: FeaturedImage | null;
  memberCount: number;
  conditions: string[];
  risk: ChapterRisk;
  eventsFeedUrl: string | null;
  eventsFeedType: EventFeedType;
  /** The last import of the feed, as one line; null before the first run. */
  feedStatus: string | null;
}

/** "12 events, synced 2026-12-03 09:00 UTC" or "Failed 2026-12-03 10:00 UTC: HTTP 503 (…)". */
export function feedStatusLine(feed: FeedRun): string {
  const synced = `${feed.events.length} events, synced ${formatUtc(feed.syncedAt)}`;
  if (feed.error === null) return synced;
  const last = feed.syncedAt ? ` (still showing ${synced})` : "";
  return `Failed ${formatUtc(feed.attemptedAt)}: ${feed.error}${last}`;
}

export const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

function utcOffset(timeZone: string): string {
  const name = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  return name === "GMT" || !name ? "UTC+00:00" : name.replace("GMT", "UTC");
}

export function toChapterItem(c: Chapter, feed: FeedRun | null = null): ChapterItem {
  return {
    id: c.id,
    version: c.version,
    name: c.name,
    slug: c.slug,
    countryCode: c.countryCode,
    region: chapterRegion(c.countryCode),
    country: regionNames.of(c.countryCode) ?? c.countryCode,
    timezone: c.timezone,
    utcOffset: utcOffset(c.timezone),
    active: c.active,
    logo: c.logo,
    contactName: c.contactName,
    contactPublic: c.contactPublic,
    description: c.description,
    role: c.role,
    phone: c.phone,
    website: c.website,
    email: c.email,
    instagram: c.instagram,
    facebook: c.facebook,
    x: c.x,
    youtube: c.youtube,
    linkedin: c.linkedin,
    socials: [...c.socials],
    scenery: c.scenery,
    memberCount: c.memberCount,
    conditions: [...c.conditions],
    risk: c.risk,
    eventsFeedUrl: c.eventsFeedUrl,
    eventsFeedType: c.eventsFeedType,
    feedStatus: feed && c.eventsFeedUrl ? feedStatusLine(feed) : null,
  };
}
