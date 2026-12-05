import type { Database } from "./store";
import type { Snapshot } from "@website/audit";
import type { FeaturedImage } from "@website/domain/content";
import {
  toPublicChapter,
  type Chapter,
  type ChapterRisk,
  type EventFeedType,
  type PublicChapter,
  type SocialLink,
} from "@website/domain/organizations";
import { createSluggedStore, toDate } from "./slugged";

export type ChapterFields = Omit<Chapter, "id" | "version" | "createdAt" | "updatedAt">;

function toChapter(id: string, data: Record<string, unknown>): Chapter {
  return {
    id,
    slug: data["slug"] as string,
    name: data["name"] as string,
    countryCode: data["countryCode"] as string,
    active: data["active"] as boolean,
    timezone: data["timezone"] as string,
    logo: data["logo"] as FeaturedImage | null,
    contactName: data["contactName"] as string,
    contactPublic: data["contactPublic"] as string,
    description: (data["description"] as string | undefined) ?? "",
    role: (data["role"] as string | null | undefined) ?? null,
    phone: (data["phone"] as string | null | undefined) ?? null,
    website: data["website"] as string | null,
    email: data["email"] as string | null,
    instagram: data["instagram"] as string | null,
    facebook: (data["facebook"] as string | null | undefined) ?? null,
    x: (data["x"] as string | null | undefined) ?? null,
    youtube: (data["youtube"] as string | null | undefined) ?? null,
    linkedin: (data["linkedin"] as string | null | undefined) ?? null,
    socials: data["socials"] as SocialLink[],
    scenery: (data["scenery"] as FeaturedImage | null | undefined) ?? null,
    memberCount: (data["memberCount"] as number | undefined) ?? 0,
    conditions: (data["conditions"] as string[] | undefined) ?? [],
    risk: (data["risk"] as ChapterRisk | undefined) ?? "none",
    eventsFeedUrl: (data["eventsFeedUrl"] as string | null | undefined) ?? null,
    eventsFeedType: (data["eventsFeedType"] as EventFeedType | undefined) ?? "ics",
    version: data["version"] as number,
    createdAt: toDate(data["createdAt"]) as Date,
    updatedAt: toDate(data["updatedAt"]) as Date,
    deletedAt: toDate(data["deletedAt"]),
  };
}

export function chapterSnapshot(c: ChapterFields): Snapshot {
  return {
    slug: c.slug,
    name: c.name,
    countryCode: c.countryCode,
    active: c.active,
    timezone: c.timezone,
    logo: c.logo ? { ...c.logo } : null,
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
    socials: c.socials.map((s) => ({ ...s })),
    scenery: c.scenery ? { ...c.scenery } : null,
    memberCount: c.memberCount,
    conditions: [...c.conditions],
    risk: c.risk,
    eventsFeedUrl: c.eventsFeedUrl,
    eventsFeedType: c.eventsFeedType,
  };
}

const chapters = (db: Database) =>
  createSluggedStore<Chapter>(db, {
    collection: "chapters",
    slug: { collection: "chapterSlugs", key: (c) => c.slug },
    fromDoc: toChapter,
    snapshot: chapterSnapshot,
    fixed: () => ({}),
  });

export function createSqlChapterStore(db: Database) {
  const store = chapters(db);
  return {
    async listForAdmin(): Promise<Chapter[]> {
      const snapshot = await store.docs.orderBy("name").get();
      return snapshot.docs.map((doc) => store.read(doc.id, doc.data())).filter((c) => !c.deletedAt);
    },
    get: store.get,
    write: store.write,
  };
}

export type SqlChapterStore = ReturnType<typeof createSqlChapterStore>;

export function createSqlChapterReader(db: Database) {
  const store = chapters(db);
  return {
    async listActive(): Promise<PublicChapter[]> {
      const snapshot = await store.docs.where("active", "==", true).orderBy("name").get();
      return snapshot.docs
        .map((doc) => store.read(doc.id, doc.data()))
        .filter((c) => !c.deletedAt)
        .map(toPublicChapter);
    },
  };
}

export type SqlChapterReader = ReturnType<typeof createSqlChapterReader>;
