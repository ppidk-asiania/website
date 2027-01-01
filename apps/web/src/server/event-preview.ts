import "server-only";
import type { PublicEvent } from "@website/domain/events";
import { readEventPreview } from "@website/security";

/** The event of a signed link from admin, also a draft; null for anyone without a valid link. */
export function createEventPreview(deps: {
  readonly find: (id: string) => Promise<PublicEvent | null>;
  readonly secret: () => string;
  readonly now: () => Date;
}) {
  return async (token: string): Promise<PublicEvent | null> => {
    const id = readEventPreview(token, deps.secret(), deps.now());
    return id === null ? null : deps.find(id);
  };
}
