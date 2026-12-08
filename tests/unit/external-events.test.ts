import { describe, expect, it } from "vitest";
import type { ImportedEvent } from "@website/domain/events";
import { eventQuery, pageOfEvents } from "../../apps/web/src/lib/event-query";
import { toExternalEvent } from "../../apps/web/src/server/external-events";

const imported = (extra: Partial<ImportedEvent> = {}): ImportedEvent => ({
  id: "e1",
  title: "PPIT Webinar",
  type: "webinar",
  startsAt: new Date("2026-12-10T02:00:00Z"),
  endsAt: null,
  timezone: "Asia/Shanghai",
  location: "Nanjing",
  description: "Beasiswa",
  url: "https://ppit.example/events/e1",
  ...extra,
});

describe("events imported from national PPI websites, on /events", () => {
  it("are listed as events of their PPI that link to their own site", () => {
    expect(toExternalEvent(imported(), "chapter-cn")).toEqual(
      expect.objectContaining({
        id: "chapter-cn:e1",
        slug: "chapter-cn:e1",
        chapterId: "chapter-cn",
        title: "PPIT Webinar",
        type: "webinar",
        timezone: "Asia/Shanghai",
        bannerImage: null,
        registration: null,
        cancelledAt: null,
        url: "https://ppit.example/events/e1",
      }),
    );
  });

  it("are searched, filtered by type and PPI and paged together with our own events", () => {
    const items = [
      toExternalEvent(imported(), "chapter-cn"),
      toExternalEvent(imported({ id: "e2", title: "Meetup", type: "workshop" }), "chapter-cn"),
      toExternalEvent(imported({ id: "e3" }), "chapter-jp"),
    ];
    const now = new Date("2026-12-03T00:00:00Z");
    const ids = (params: Record<string, string>) =>
      pageOfEvents(items, eventQuery(params), now).items.map((e) => e.id);
    expect(ids({ category: "webinar", ppi: "chapter-cn" })).toEqual(["chapter-cn:e1"]);
    expect(ids({ q: "meetup" })).toEqual(["chapter-cn:e2"]);
  });
});
