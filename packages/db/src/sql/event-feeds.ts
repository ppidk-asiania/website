import type { ImportedEvent } from "@website/domain/events";
import { toDate } from "./slugged";
import type { Database } from "./store";

/** One PPI's imported events and how its last sync went (doc id = chapter id). */
export interface EventFeedState {
  readonly chapterId: string;
  readonly events: readonly ImportedEvent[];
  /** Last successful sync; null until one succeeds. */
  readonly syncedAt: Date | null;
  readonly attemptedAt: Date;
  /** Why the last attempt failed; null when it succeeded. */
  readonly error: string | null;
}

type StoredEvent = Omit<ImportedEvent, "startsAt" | "endsAt"> & {
  startsAt: string;
  endsAt: string | null;
};

const toStored = (e: ImportedEvent): StoredEvent => ({
  ...e,
  startsAt: e.startsAt.toISOString(),
  endsAt: e.endsAt?.toISOString() ?? null,
});

const fromStored = (e: StoredEvent): ImportedEvent => ({
  id: e.id,
  title: e.title,
  type: e.type,
  startsAt: new Date(e.startsAt),
  endsAt: e.endsAt === null ? null : new Date(e.endsAt),
  timezone: e.timezone,
  location: e.location,
  description: e.description,
  url: e.url,
});

function list(db: Database) {
  return async (): Promise<EventFeedState[]> => {
    const found = await db.collection("eventFeeds").get();
    return found.docs.map((doc) => {
      const data = doc.data();
      return {
        chapterId: doc.id,
        events: (data["events"] as StoredEvent[]).map(fromStored),
        syncedAt: toDate(data["syncedAt"]),
        attemptedAt: toDate(data["attemptedAt"]) as Date,
        error: (data["error"] as string | null) ?? null,
      };
    });
  };
}

/** Written only by the admin cron job `event-feeds`. */
export function createSqlEventFeedStore(db: Database) {
  const feeds = db.collection("eventFeeds");
  return {
    list: list(db),
    async saved(chapterId: string, events: readonly ImportedEvent[], now: Date): Promise<void> {
      await feeds
        .doc(chapterId)
        .set({ events: events.map(toStored), syncedAt: now, attemptedAt: now, error: null });
    },
    /** Keeps the last good events: a PPI site that is down does not empty its events. */
    async failed(chapterId: string, error: string, now: Date): Promise<void> {
      await db.runTransaction(async (tx) => {
        const ref = feeds.doc(chapterId);
        const current = await tx.get(ref);
        tx.set(ref, {
          events: current.get("events") ?? [],
          syncedAt: toDate(current.get("syncedAt")),
          attemptedAt: now,
          error,
        });
      });
    },
    async remove(chapterId: string): Promise<void> {
      await db.runTransaction((tx) => {
        tx.delete(feeds.doc(chapterId));
        return Promise.resolve();
      });
    },
  };
}

export function createSqlEventFeedReader(db: Database) {
  return { list: list(db) };
}

export type SqlEventFeedStore = ReturnType<typeof createSqlEventFeedStore>;
export type SqlEventFeedReader = ReturnType<typeof createSqlEventFeedReader>;
