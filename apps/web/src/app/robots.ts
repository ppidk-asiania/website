import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getWebEnv } from "@/server/env";

/** Cloudflare puts its own rules (AI crawlers) above this file on the live site. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection(); // WEB_URL is only known at run time
  const origin = getWebEnv().WEB_URL;
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(origin ? { sitemap: new URL("/sitemap.xml", origin).href } : {}),
  };
}
