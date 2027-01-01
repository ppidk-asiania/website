import { signLink, verifyLink } from "./signatures";

const USE = "event-preview";

/** Lets the staff member who opens it see one event on the public site before it is published, for an hour. */
export function signEventPreview(eventId: string, secret: string, now: Date): string {
  return signLink({ use: USE, id: eventId }, secret, new Date(now.getTime() + 3_600_000));
}

/** The event id of a valid preview link; null when it is not one of ours, or too old. */
export function readEventPreview(token: string, secret: string, now: Date): string | null {
  const data = verifyLink(token, secret, now);
  return data?.["use"] === USE ? (data["id"] ?? null) : null;
}
