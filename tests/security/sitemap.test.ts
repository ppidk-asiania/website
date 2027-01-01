import { describe, expect, it } from "vitest";
import { sitemapEntries } from "../../apps/web/src/server/sitemap";

const none = { events: [], news: [], albums: [], recruitments: [] };
const urls = (content: Parameters<typeof sitemapEntries>[1]) =>
  sitemapEntries("https://ppiasiania.id", content).map((entry) => entry.url);

describe("sitemap.xml", () => {
  it("lists the public pages with the site address", () => {
    const list = urls(none);
    expect(list[0]).toBe("https://ppiasiania.id/");
    for (const path of ["/about", "/events", "/news", "/gallery", "/map", "/terms", "/privacy"])
      expect(list).toContain(`https://ppiasiania.id${path}`);
  });

  it("adds every published event, article, album and recruitment", () => {
    const list = urls({
      events: [{ slug: "simposium" }],
      news: [{ slug: "kabar" }],
      albums: [{ slug: "foto" }],
      recruitments: [{ id: "r1" }],
    });
    expect(list.slice(-4)).toEqual([
      "https://ppiasiania.id/events/simposium",
      "https://ppiasiania.id/news/kabar",
      "https://ppiasiania.id/gallery/foto",
      "https://ppiasiania.id/recruitment/r1",
    ]);
    expect(new Set(list).size).toBe(list.length);
  });

  it("never lists pages that need an account, a code or a token", () => {
    for (const url of urls(none))
      expect(new URL(url).pathname).not.toMatch(
        /^\/(settings|login|signup|get-started|attend|verify|certificates|letter-archive|f|test|api)(\/|$)/,
      );
  });
});
