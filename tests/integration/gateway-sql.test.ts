import { describe, expect, it } from "vitest";
import { createSqlGatewayEventReader } from "@website/db/sql";
import type { EventEntity } from "@website/domain/events";
import { createDepsFromEnv } from "../../apps/gateway/src/deps";
import { fakeDb } from "../support/fake-db";

type Db = Parameters<typeof createSqlGatewayEventReader>[0];
const now = new Date("2026-12-03T00:00:00Z");
const later = new Date("2026-12-05T00:00:00Z");

const event = (id: string, slug: string, changes: Partial<EventEntity> = {}): EventEntity => ({
  id,
  version: 1,
  createdAt: now,
  updatedAt: now,
  deletedAt: null,
  slug,
  title: id,
  summary: null,
  startsAt: new Date("2027-01-01T00:00:00Z"),
  endsAt: null,
  timezone: "Asia/Tokyo",
  location: null,
  chapterId: "jp",
  published: true,
  capacity: null,
  registrationClosesAt: null,
  type: "conference",
  description: "",
  bannerImage: null,
  registrationUrl: null,
  schedule: [],
  speakers: [],
  sponsors: [],
  publishAt: null,
  approvalRequestedAt: null,
  approvalRequestedBy: null,
  approvedAt: null,
  approvedBy: null,
  rejectionNote: null,
  cancelledAt: null,
  cancelReason: null,
  finalAttendance: null,
  attendanceNote: null,
  recapUrl: null,
  registration: null,
  fee: null,
  ...changes,
});

async function reader() {
  const fake = fakeDb();
  const events = [
    event("e1", "a-summit"),
    event("e2", "b-draft", { published: false }),
    event("e3", "c-deleted", { deletedAt: now }),
    event("e4", "d-singapore", { chapterId: "sg", updatedAt: later }),
    event("e5", "e-scheduled", { publishAt: later }),
  ];
  for (const { id, ...data } of events) await fake.db.collection("events").doc(id).set(data);
  return createSqlGatewayEventReader(fake.db as unknown as Db, () => now);
}

describe("gateway event reader (MySQL)", () => {
  it("pages live published events by slug; hidden events never show", async () => {
    const events = await reader();
    const first = await events.listPublished({ limit: 2 });
    expect(first.items.map((e) => e.id)).toEqual(["e1"]);
    expect(first.nextCursor).toBe("c-deleted");
    const second = await events.listPublished({ limit: 2, cursor: first.nextCursor! });
    expect(second.items.map((e) => e.id)).toEqual(["e4"]);
    expect(second.nextCursor).toBeNull();
  });

  it("filters by chapter and by last change", async () => {
    const events = await reader();
    expect((await events.listPublished({ limit: 10, chapterId: "sg" })).items).toHaveLength(1);
    const changed = await events.listPublished({ limit: 10, updatedSince: now });
    expect(changed.items.map((e) => e.id)).toEqual(["e4"]);
  });

  it("finds a live event by id only", async () => {
    const events = await reader();
    expect((await events.findById("e1"))?.slug).toBe("a-summit");
    expect(await events.findById("e2")).toBeNull();
    expect(await events.findById("missing")).toBeNull();
    expect(await events.findById("../x")).toBeNull();
  });
});

describe("gateway environment", () => {
  const production = {
    APP_ENV: "production",
    API_KEY_PEPPER: "gateway-env-pepper-0123456789abcdef0123",
    RATE_LIMIT_SECRET: "gateway-env-rate-limit-0123456789abcdef",
  };

  it("refuses to start in staging or production without a database", () => {
    expect(() => createDepsFromEnv(production)).toThrow(/DATABASE_URL/);
    expect(() =>
      createDepsFromEnv({ ...production, APP_ENV: "staging", DATABASE_URL: "mysql://u:p@h/db" }),
    ).not.toThrow();
  });

  it("uses MySQL and live keys in production, in-memory test keys in development", () => {
    const live = createDepsFromEnv({ ...production, DATABASE_URL: "mysql://u:p@localhost/db" });
    expect(live.keyEnvironment).toBe("live");
    expect(live.now()).toBeInstanceOf(Date);
    const dev = createDepsFromEnv({
      APP_ENV: "development",
      API_KEY_PEPPER: production.API_KEY_PEPPER,
    });
    expect(dev.keyEnvironment).toBe("test");
  });

  it("relays e-mail only when the SMTP account and the sender address are set", () => {
    const dev = { APP_ENV: "development", API_KEY_PEPPER: production.API_KEY_PEPPER };
    expect(createDepsFromEnv(dev).email).toBeUndefined();
    const mail = createDepsFromEnv({
      ...dev,
      MAIL_USERNAME: "bot@ppiasiania.id",
      MAIL_PASSWORD: "app-password",
      EMAIL_FROM_TRANSACTIONAL: "PPIDK (noreply) <bot@ppiasiania.id>",
      MAIL_REPLY_TO_ADDRESS: "kesekretariatan@ppiasiania.id",
    });
    expect(mail.email?.from).toBe("PPIDK (noreply) <bot@ppiasiania.id>");
  });
});
