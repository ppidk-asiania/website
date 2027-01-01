import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getWebEnv } from "@/server/env";
import { publicEvents } from "@/server/events";
import { publicAlbums } from "@/server/gallery";
import { publicNews } from "@/server/news";
import { publishedRecruitments } from "@/server/recruitment-wiring";
import { sitemapEntries } from "@/server/sitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // the build has neither the database nor WEB_URL
  const [events, news, albums, recruitments] = await Promise.all([
    publicEvents(),
    publicNews(),
    publicAlbums(),
    publishedRecruitments(),
  ]);
  const origin = getWebEnv().WEB_URL ?? "http://localhost:3000";
  return sitemapEntries(origin, { events, news, albums, recruitments });
}
