import { signLink, verifyLink } from "./signatures";

/** The cached data of the web app that the admin changes (`cacheTag` in `apps/web/src/server`). */
export const WEB_CACHE_TAGS = [
  "chapters",
  "event-feeds",
  "events",
  "forms",
  "gallery",
  "inventory",
  "news",
  "opportunities",
  "orgUnits",
  "org-documents",
  "recruitment",
  "sponsors",
  "supporters",
  "universities",
  "welcome",
] as const;
export type WebCacheTag = (typeof WEB_CACHE_TAGS)[number];

const USE = "web-refresh";

/** The message admin sends to web after a change: the tags to read again, valid for one minute. */
export function signWebRefresh(tags: readonly WebCacheTag[], secret: string, now: Date): string {
  return signLink({ use: USE, tags: tags.join(",") }, secret, new Date(now.getTime() + 60_000));
}

/** The known tags of a valid message; null when it is not one of ours, or too old. */
export function readWebRefresh(token: string, secret: string, now: Date): WebCacheTag[] | null {
  const data = verifyLink(token, secret, now);
  if (data?.["use"] !== USE) return null;
  const asked = new Set(data["tags"]?.split(","));
  return WEB_CACHE_TAGS.filter((tag) => asked.has(tag));
}
