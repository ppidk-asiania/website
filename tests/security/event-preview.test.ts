import { describe, expect, it } from "vitest";
import { createSqlEventReader } from "@website/db/sql";
import { readEventPreview, signEventPreview, signLink } from "@website/security";
import { createEventPreview } from "../../apps/web/src/server/event-preview";
import { fakeDb } from "../support/fake-db";

const SECRET = "s".repeat(32);
const now = new Date("2026-10-18T05:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

const event = (extra: Record<string, unknown> = {}) => ({
  slug: "draft-talk",
  title: "Draft talk",
  type: "seminar",
  startsAt: now,
  endsAt: null,
  timezone: "Asia/Tokyo",
  registrationClosesAt: null,
  location: "",
  chapterId: null,
  description: "",
  bannerImage: null,
  registrationUrl: null,
  schedule: [],
  speakers: [],
  sponsors: [],
  published: false,
  publishAt: null,
  version: 1,
  createdAt: now,
  updatedAt: now,
  deletedAt: null,
  ...extra,
});

describe("the preview link of an event", () => {
  it("names one event, for one hour, and is no other token", () => {
    const token = signEventPreview("e1", SECRET, now);
    expect(readEventPreview(token, SECRET, later(59 * 60_000))).toBe("e1");
    expect(readEventPreview(token, SECRET, later(61 * 60_000))).toBeNull();
    expect(readEventPreview(token, "x".repeat(32), now)).toBeNull();
    expect(readEventPreview(signLink({ uid: "u1", id: "e1" }, SECRET), SECRET, now)).toBeNull();
    expect(readEventPreview(signLink({ use: "event-preview" }, SECRET), SECRET, now)).toBeNull();
  });

  it("shows a draft to who holds the link, without the staff fields; never a deleted event", async () => {
    const fake = fakeDb();
    fake.docs.set("events/e1", event());
    fake.docs.set("events/e2", event({ slug: "gone", deletedAt: now }));
    const reader = createSqlEventReader(
      fake.db as unknown as Parameters<typeof createSqlEventReader>[0],
    );
    const preview = createEventPreview({
      find: (id) => reader.findForPreview(id),
      secret: () => SECRET,
      now: () => now,
    });
    const shown = await preview(signEventPreview("e1", SECRET, now));
    expect(shown).toMatchObject({ id: "e1", title: "Draft talk" });
    expect(shown).not.toHaveProperty("published");
    expect(await reader.findPublishedBySlug("draft-talk", now)).toBeNull();
    expect(await preview(signEventPreview("e2", SECRET, now))).toBeNull();
    expect(await preview(signEventPreview("nope", SECRET, now))).toBeNull();
    expect(await preview("rubbish")).toBeNull();
  });
});
