import "server-only";
import type { MetadataRoute } from "next";

// Without /recruitment: it redirects to the vacancy when only one is open, and every vacancy is listed.
const PAGES = [
  "/",
  "/about",
  "/events",
  "/news",
  "/gallery",
  "/map",
  "/universities",
  "/opportunities",
  "/opportunities/archive",
  "/inventory",
  "/documents",
  "/sponsorship",
  "/donate",
  "/terms",
  "/privacy",
];

interface SitemapContent {
  readonly events: readonly { readonly slug: string }[];
  readonly news: readonly { readonly slug: string }[];
  readonly albums: readonly { readonly slug: string }[];
  readonly recruitments: readonly { readonly id: string }[];
}

/** Every page a search engine may list; pages behind an account, a code or a token stay out. */
export function sitemapEntries(origin: string, content: SitemapContent): MetadataRoute.Sitemap {
  return [
    ...PAGES,
    ...content.events.map((e) => `/events/${e.slug}`),
    ...content.news.map((n) => `/news/${n.slug}`),
    ...content.albums.map((a) => `/gallery/${a.slug}`),
    ...content.recruitments.map((r) => `/recruitment/${r.id}`),
  ].map((path) => ({ url: new URL(path, origin).href }));
}
