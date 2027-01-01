import type { Database, Query } from "./store";
import type { Snapshot } from "@website/audit";
import type { FeaturedImage } from "@website/domain/content";
import { isLive, type EventType } from "@website/domain/events";
import { toPublicAlbum, type Album, type PublicAlbum } from "@website/domain/gallery";
import { safeId } from "@website/security/validation";
import { getDocumentsByIds } from "./batch";
import { toEvent } from "./events";
import { createSluggedStore, toDate } from "./slugged";

export type AlbumFields = Omit<Album, "id" | "version" | "createdAt" | "updatedAt">;

function toAlbum(id: string, data: Record<string, unknown>): Album {
  return {
    id,
    slug: data["slug"] as string,
    eventId: data["eventId"] as string,
    eventTitle: data["eventTitle"] as string,
    eventType: (data["eventType"] as EventType | null | undefined) ?? null,
    eventStartsAt: toDate(data["eventStartsAt"]),
    eventTimezone: (data["eventTimezone"] as string | null | undefined) ?? null,
    eventLocation: (data["eventLocation"] as string | null | undefined) ?? null,
    eventDescription: (data["eventDescription"] as string | null | undefined) ?? null,
    images: data["images"] as FeaturedImage[],
    totalPhotos: data["totalPhotos"] as number | null,
    albumUrl: data["albumUrl"] as string,
    published: data["published"] as boolean,
    version: data["version"] as number,
    createdAt: toDate(data["createdAt"]) as Date,
    updatedAt: toDate(data["updatedAt"]) as Date,
    deletedAt: toDate(data["deletedAt"]),
  };
}

export function albumSnapshot(a: AlbumFields): Snapshot {
  return {
    slug: a.slug,
    eventId: a.eventId,
    eventTitle: a.eventTitle,
    eventType: a.eventType,
    eventStartsAt: a.eventStartsAt?.toISOString() ?? null,
    eventTimezone: a.eventTimezone,
    eventLocation: a.eventLocation,
    eventDescription: a.eventDescription,
    images: a.images.map((image) => ({ ...image })),
    totalPhotos: a.totalPhotos,
    albumUrl: a.albumUrl,
    published: a.published,
  };
}

const galleries = (db: Database) =>
  createSluggedStore<Album>(db, {
    collection: "galleries",
    slug: { collection: "gallerySlugs", key: (a) => a.slug },
    fromDoc: toAlbum,
    snapshot: albumSnapshot,
    fixed: () => ({}),
  });

/** The albums with their event as it is now; an event that is not online keeps the details saved with the album. */
async function withCurrentEvents(db: Database, albums: readonly Album[]): Promise<Album[]> {
  const events = await getDocumentsByIds<Record<string, unknown>>(
    db,
    "events",
    albums.map((a) => a.eventId),
  );
  const now = new Date();
  return albums.map((album) => {
    const data = events.get(album.eventId);
    const event = data ? toEvent(album.eventId, data) : null;
    if (!event || !isLive(event, now)) return album;
    return {
      ...album,
      eventTitle: event.title,
      eventType: event.type,
      eventStartsAt: event.startsAt,
      eventTimezone: event.timezone,
      eventLocation: event.location,
      eventDescription: event.description,
    };
  });
}

export function createSqlGalleryStore(db: Database) {
  const store = galleries(db);

  return {
    async listForAdmin(limit = 500): Promise<Album[]> {
      const snapshot = await store.docs.orderBy("updatedAt", "desc").limit(limit).get();
      const albums = snapshot.docs
        .map((doc) => store.read(doc.id, doc.data()))
        .filter((a) => a.deletedAt === null);
      return withCurrentEvents(db, albums);
    },
    get: store.get,
    write: store.write,

    /** Albums in the trash since `cutoff` or earlier that still list images (the `expire` job). */
    async listDeletedBefore(cutoff: Date, limit = 500): Promise<Album[]> {
      // shortcut: purged albums stay in this query, so it only scans; fine for a few hundred albums.
      const found = await store.docs.where("deletedAt", "<=", cutoff).limit(limit).get();
      return found.docs.map((doc) => store.read(doc.id, doc.data())).filter((a) => a.images.length);
    },

    async clearImages(id: string): Promise<void> {
      const ref = store.docs.doc(safeId.parse(id));
      await db.runTransaction((tx) => {
        tx.update(ref, { images: [] });
        return Promise.resolve();
      });
    },
  };
}

export type SqlGalleryStore = ReturnType<typeof createSqlGalleryStore>;

export function createSqlGalleryReader(db: Database) {
  const store = galleries(db);
  const published = async (query: Query) => {
    const albums = (await query.get()).docs
      .map((doc) => store.read(doc.id, doc.data()))
      .filter((a) => a.deletedAt === null);
    return (await withCurrentEvents(db, albums)).map(toPublicAlbum);
  };

  return {
    listPublished: (limit = 300): Promise<PublicAlbum[]> =>
      published(
        store.docs.where("published", "==", true).orderBy("updatedAt", "desc").limit(limit),
      ),

    async findPublishedBySlug(slug: string): Promise<PublicAlbum | null> {
      const album = await store.findBySlugKey(slug);
      const found = await withCurrentEvents(db, album?.published ? [album] : []);
      return found.map(toPublicAlbum)[0] ?? null;
    },

    async findPublishedByEvent(eventId: string): Promise<PublicAlbum | null> {
      const [album] = await published(
        store.docs.where("eventId", "==", eventId).where("published", "==", true).limit(1),
      );
      return album ?? null;
    },
  };
}

export type SqlGalleryReader = ReturnType<typeof createSqlGalleryReader>;
