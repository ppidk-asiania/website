import "server-only";
import type { ImportedEvent, PublicEvent } from "@website/domain/events";

/** An event imported from a national PPI's feed, listed among our own; its card links to `url`. */
export interface ExternalEvent extends PublicEvent {
  readonly url: string | null;
}

/** As one of our events of the PPI `chapterId`; the id never clashes with ours. */
export function toExternalEvent(e: ImportedEvent, chapterId: string): ExternalEvent {
  const id = `${chapterId}:${e.id}`;
  return {
    id,
    slug: id,
    title: e.title,
    type: e.type,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    timezone: e.timezone,
    registrationClosesAt: null,
    location: e.location,
    chapterId,
    description: e.description,
    bannerImage: null,
    registrationUrl: null,
    schedule: [],
    speakers: [],
    sponsors: [],
    cancelledAt: null,
    cancelReason: null,
    finalAttendance: null,
    attendanceNote: null,
    recapUrl: null,
    registration: null,
    fee: null,
    url: e.url,
  };
}
