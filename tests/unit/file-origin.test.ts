import { describe, expect, it } from "vitest";
import { pointLocalFiles, StoredTimestamp } from "../../packages/db/src/sql/store";

const WEB = "https://ppiasiania.id";

describe("uploads made on a developer machine (one database for every environment)", () => {
  it("points http://localhost files at the app's own web address, in nested values", () => {
    const doc = {
      title: "Kongres",
      bannerImage: {
        url: "http://localhost:3000/files/events/banners/a.webp",
        thumbUrl: "http://localhost:3000/files/events/banners/a_thumb.webp",
        width: 1200,
      },
      speakers: [{ photo: { thumbUrl: "http://localhost/files/events/speakers/s_thumb.webp" } }],
    };
    pointLocalFiles(doc, WEB);
    expect(doc.bannerImage.url).toBe(`${WEB}/files/events/banners/a.webp`);
    expect(doc.bannerImage.thumbUrl).toBe(`${WEB}/files/events/banners/a_thumb.webp`);
    expect(doc.bannerImage.width).toBe(1200);
    expect(doc.speakers[0]?.photo.thumbUrl).toBe(`${WEB}/files/events/speakers/s_thumb.webp`);
  });

  it("leaves every other address and text alone", () => {
    const stamp = new StoredTimestamp(1);
    const doc = {
      site: "https://example.org/files/x.webp",
      other: "http://localhost:3000/admin",
      note: "see http://localhost:3000/files/x.webp",
      at: stamp,
      none: null,
    };
    const before = structuredClone({ ...doc, at: null });
    pointLocalFiles(doc, WEB);
    expect({ ...doc, at: null }).toEqual(before);
    expect(doc.at).toBe(stamp);
  });
});
