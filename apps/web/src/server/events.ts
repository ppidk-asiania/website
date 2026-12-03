import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { lazyEnv } from "@website/config/env";
import {
  createSqlCommitteeStore,
  createSqlEventReader,
  createSqlFormWebStore,
  createSqlRegistrationStore,
  type SignedInAccount,
} from "@website/db/sql";
import {
  checkInOutcome,
  evaluationWindow,
  registrationId,
  type PublicEvent,
} from "@website/domain/events";
import { keyedHash, sha256Hex } from "@website/security";
import { createRecaptchaVerifier, passesCaptcha } from "./captcha";
import { activeChapters } from "./chapters";
import { webDb, webStorage } from "./db";
import { randomUUID } from "node:crypto";
import { createEventProofUpload } from "./event-proof";
import { EVENT_SOURCES, fetchSourceEvents, type ExternalEvent } from "./external-events";
import { getWebEnv } from "./env";
import { messenger } from "./messaging";
import { logger } from "./session";
import { hasCompleteProfile } from "./profile-wiring";
import { formWindow } from "@website/domain/forms";
import { publicFormByToken, publishedPublicForms } from "./forms-wiring";
import {
  createEventFormRegistration,
  createEventRegistration,
  createFormRegistrationTransaction,
} from "./registrations";

const reader = lazyEnv(() => createSqlEventReader(webDb()));
export const registrations = lazyEnv(() => createSqlRegistrationStore(webDb()));

export async function publicEvents(): Promise<PublicEvent[]> {
  "use cache";
  cacheTag("events");
  cacheLife("minutes");
  return reader().listPublished();
}

/**
 * One PPI website's events, cached on its own: a site that is down or changed only drops its own
 * events from the list, logs a warning and is tried again after a few minutes.
 */
export async function externalEvents(sourceId: string): Promise<ExternalEvent[]> {
  "use cache";
  cacheTag("external-events");
  const source = EVENT_SOURCES.find((s) => s.id === sourceId);
  if (!source) return [];
  try {
    const items = await fetchSourceEvents(source, fetch);
    cacheLife("hours");
    return items;
  } catch (error) {
    logger().warn("external_events_failed", { source: source.id, error: String(error) });
    cacheLife("minutes");
    return [];
  }
}

/** Our events and those of the other PPI websites in one list, newest first. */
export async function listedEvents(): Promise<(PublicEvent | ExternalEvent)[]> {
  const [own, chapters, external] = await Promise.all([
    publicEvents(),
    activeChapters(),
    Promise.all(EVENT_SOURCES.map((source) => externalEvents(source.id))),
  ]);
  // A PPI website's events belong to the national PPI (chapter) of its country.
  const theirs = EVENT_SOURCES.flatMap((source, i) => {
    const chapterId = chapters.find((c) => c.countryCode === source.countryCode)?.id ?? null;
    return (external[i] ?? []).map((e) => ({ ...e, chapterId }));
  });
  return [...own, ...theirs].sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
}

export async function publicEventBySlug(slug: string): Promise<PublicEvent | null> {
  "use cache";
  cacheTag("events");
  cacheLife("minutes");
  return reader().findPublishedBySlug(slug);
}

const committees = lazyEnv(() => createSqlCommitteeStore(webDb()));

/**
 * The open forms an event links (N1.6, N1.7): volunteer sign-up and committee application before the event,
 * the evaluation after it, and the committee evaluation while its window is open.
 */
export async function eventFormLinks(eventId: string, now: Date) {
  const committee = await committees().get(eventId);
  if (!committee) return [];
  const wanted = [
    ...committee.applicationForms.map((l) => ({ id: l.formId, kind: l.kind })),
    ...(committee.evaluation.formId
      ? [{ id: committee.evaluation.formId, kind: "evaluation" as const }]
      : []),
    ...(committee.evaluation.committeeFormId &&
    evaluationWindow(committee.evaluation, now) === "open"
      ? [{ id: committee.evaluation.committeeFormId, kind: "committeeEval" as const }]
      : []),
  ];
  if (wanted.length === 0) return [];
  const open = await publishedPublicForms();
  return wanted.flatMap((link) => {
    const form = open.find((f) => f.id === link.id);
    return form && form.publicToken && formWindow(form, now) === "open"
      ? [{ kind: link.kind, title: form.title, token: form.publicToken }]
      : [];
  });
}

const forms = lazyEnv(() => createSqlFormWebStore(webDb()));

const registrationDeps = () => {
  const env = getWebEnv();
  const verifier = env.RECAPTCHA_SECRET_KEY
    ? createRecaptchaVerifier({ secret: env.RECAPTCHA_SECRET_KEY, fetchImpl: fetch })
    : null;
  return {
    findEvent: (slug: string) => reader().findPublishedBySlug(slug),
    captcha: (token: string) =>
      passesCaptcha(
        verifier,
        { minScore: env.RECAPTCHA_MIN_SCORE ?? 0.5, appEnv: env.APP_ENV },
        token,
        "event_register",
      ),
    send: (message: Parameters<ReturnType<typeof messenger>["send"]>[0], key: string) =>
      messenger().send(message, key),
    profileComplete: hasCompleteProfile,
    now: () => new Date(),
  };
};

export const registerForEvent = lazyEnv(() =>
  createEventRegistration({
    ...registrationDeps(),
    register: (eventId, userId, now) => registrations().register(eventId, userId, now),
  }),
);

/** The wizard of an event that asks questions: one submit writes the registration and the answers. */
export const registerForEventWithForm = lazyEnv(() =>
  createEventFormRegistration({
    ...registrationDeps(),
    registerWithForm: createFormRegistrationTransaction({
      forms: forms(),
      registrations: registrations(),
    }),
  }),
);

/** The event and the form it asks, as the signed-in member sees them (null: no such event or no form). */
export async function eventRegistrationWizard(slug: string, user: SignedInAccount) {
  const event = await reader().findPublishedBySlug(slug);
  if (!event) return null;
  const setup = await registrations().setupOf(event.id);
  const token = setup && (await forms().tokenOf(setup.formId));
  const view = token ? await publicFormByToken()(token, user) : null;
  return { event, hasForm: setup !== null, view };
}

/** The proof of a payment made outside the platform (N1.3). */
export const uploadEventProof = lazyEnv(() =>
  createEventProofUpload({
    events: reader(),
    registrations: registrations(),
    storage: webStorage(),
    now: () => new Date(),
    uuid: randomUUID,
  }),
);

/**
 * What the ticket page shows: the event, how to pay (paid events) and the member's own registration (null: not
 * theirs to see). A confirmed registration also gets its QR token (N1.4): the token is derived from a keyed hash
 * of the registration id, so it can be shown again at any time, and only its hash is stored for the scanner.
 */
export async function eventTicket(slug: string, user: SignedInAccount) {
  const found = await reader().findTicketEvent(slug);
  if (!found) return null;
  const mine = await registrations().ownRegistration(found.event.id, user.uid);
  if (!mine) return null;
  const secret = getWebEnv().SUBSCRIBER_HASH_SECRET;
  const mayEnter = checkInOutcome({ ...mine, checkedInAt: null }) === "checked_in";
  let ticketToken: string | null = null;
  if (mayEnter && secret) {
    ticketToken = keyedHash("event-ticket", registrationId(found.event.id, user.uid), secret).slice(
      0,
      32,
    );
    await registrations().setTicketHash(
      found.event.id,
      user.uid,
      sha256Hex(new TextEncoder().encode(ticketToken)),
    );
  }
  return { ...found, mine, ticketToken };
}
