import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Snapshot } from "@website/audit";
import type { SqlCalendarStore } from "@website/db/sql";
import type { Meeting } from "@website/domain/meetings";
import type { LpjReport, Program } from "@website/domain/programs";
import { RuleViolationError, PUBLIC_NAME } from "@website/domain/shared";
import {
  calendarItems,
  CalendarEntryInputSchema,
  entryFields,
  HolidayInputSchema,
  toIcs,
  type CalendarEntry,
  type CalendarItem,
  type HolidayInput,
} from "@website/domain/tasks";
import type { ZoomRequest, ZoomSettings } from "@website/domain/zoom";
import {
  can,
  canAccessAdmin,
  canInSomeScope,
  type Principal,
  type ResourceContext,
} from "@website/permissions";
import { safeId } from "@website/security/validation";
import { createGuardedAction, type AuditBuilder } from "./guarded-action";
import { canSeeMeeting } from "./meetings";
import { scopeOfBooking } from "./zoom";

const DAY = 86_400_000;

export interface CalendarDeps {
  readonly meetings: (from: Date, to: Date) => Promise<Meeting[]>;
  readonly zoom: (from: Date, to: Date) => Promise<ZoomRequest[]>;
  readonly chapterNames?: () => Promise<Map<string, string>>;
  readonly zoomSettings: () => Promise<Pick<ZoomSettings, "licences" | "concurrentPerLicence">>;
  readonly programs: () => Promise<Program[]>;
  readonly lpj: () => Promise<LpjReport[]>;
  readonly store: Pick<
    SqlCalendarStore,
    | "listHolidays"
    | "saveHoliday"
    | "listEntries"
    | "getEntry"
    | "saveEntry"
    | "feedVersion"
    | "revokeFeed"
  >;
  readonly unitPath: (orgUnitId: string) => Promise<readonly string[] | null>;
  readonly principalOf: (uid: string) => Promise<Principal | null>;
  readonly secret: string | null;
  readonly adminUrl: string;
  readonly now: () => Date;
}

function visibleTo(
  principal: Principal,
  input: {
    meetings: Meeting[];
    zoom: ZoomRequest[];
    programs: Program[];
    lpj: LpjReport[];
  },
) {
  const uid = principal.userId;
  return {
    meetings: input.meetings.filter((m) => canSeeMeeting(principal, m)),
    zoom: input.zoom.filter(
      (z) => z.requestedBy === uid || can(principal, "zoom.read", scopeOfBooking(z)),
    ),
    programs: input.programs.filter(
      (p) =>
        p.pics.includes(uid) || can(principal, "programs.read", { orgUnitPath: p.orgUnitPath }),
    ),
    lpj: input.lpj.filter(
      (l) => l.pics.includes(uid) || can(principal, "lpj.read", { orgUnitPath: l.orgUnitPath }),
    ),
  };
}

/** Where an entry belongs, for the permission check. The region is global only (no unit, no chapter). */
const entryScope = (entry: Pick<CalendarEntry, "chapterId" | "orgUnitPath">): ResourceContext =>
  entry.chapterId !== null ? { chapterId: entry.chapterId } : { orgUnitPath: entry.orgUnitPath };

const canSeeEntry = (principal: Principal, entry: CalendarEntry) =>
  entry.scope === "region" || can(principal, "calendar.read", entryScope(entry));

const inRange = (item: CalendarItem, from: Date, to: Date) => {
  const fromDay = from.toISOString().slice(0, 10);
  const toDay = to.toISOString().slice(0, 10);
  return item.day !== null
    ? item.day >= fromDay && item.day <= toDay
    : (item.end as Date) > from && (item.start as Date) < to;
};

export function createCalendar(deps: CalendarDeps) {
  async function items(principal: Principal, from: Date, to: Date): Promise<CalendarItem[]> {
    const [meetings, zoom, settings, programs, lpj, holidays, entries, chapterNames] =
      await Promise.all([
        deps.meetings(from, to),
        deps.zoom(new Date(from.getTime() - DAY), to),
        deps.zoomSettings(),
        deps.programs(),
        deps.lpj(),
        deps.store.listHolidays(),
        deps.store.listEntries(),
        deps.chapterNames?.(),
      ]);
    const mine = visibleTo(principal, { meetings, zoom, programs, lpj });
    return calendarItems({
      ...mine,
      holidays,
      entries: entries.filter((e) => canSeeEntry(principal, e)),
      ...(chapterNames && { chapterNames }),
      zoomCapacity: settings.licences * settings.concurrentPerLicence,
    })
      .filter((item) => inRange(item, from, to))
      .sort(
        (a, b) =>
          (a.day ?? (a.start as Date).toISOString()).localeCompare(
            b.day ?? (b.start as Date).toISOString(),
          ) || a.title.localeCompare(b.title),
      );
  }

  const sign = (uid: string, version: number) =>
    createHmac("sha256", deps.secret as string)
      .update(`calendar:${uid}:${version}`)
      .digest("base64url");

  async function feedUrl(uid: string): Promise<string | null> {
    if (!deps.secret) return null;
    return `${deps.adminUrl}/calendar/${uid}.${sign(uid, await deps.store.feedVersion(uid))}.ics`;
  }

  const notFound = () =>
    new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

  async function feed(file: string): Promise<Response> {
    const match = /^([A-Za-z0-9_-]{1,128})\.([A-Za-z0-9_-]{43})\.ics$/.exec(file);
    if (!deps.secret || !match) return notFound();
    const [, uid, signature] = match as unknown as [string, string, string];
    const expected = Buffer.from(sign(uid, await deps.store.feedVersion(uid)));
    if (!timingSafeEqual(Buffer.from(signature), expected)) return notFound();
    const principal = await deps.principalOf(uid);
    if (
      !principal?.active ||
      !canAccessAdmin(principal) ||
      !canInSomeScope(principal, "calendar.read")
    ) {
      return notFound();
    }
    const now = deps.now();
    const list = await items(
      principal,
      new Date(now.getTime() - 30 * DAY),
      new Date(now.getTime() + 365 * DAY),
    );
    return new Response(toIcs(list, { name: PUBLIC_NAME.short, baseUrl: deps.adminUrl, now }), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const revokeFeed = createGuardedAction({
    permission: "calendar.read",
    inSomeScope: true,
    input: z.object({}).strict(),
    handler: async (_input, principal) => {
      await deps.store.revokeFeed(principal.userId, deps.now());
      return { url: await feedUrl(principal.userId) };
    },
  });

  const holidayAudit =
    (audit: AuditBuilder, action: "CREATE" | "DELETE", title: string, after: HolidayInput | null) =>
    (id: string) =>
      audit({
        module: "calendar",
        action,
        resourceType: "holiday",
        resourceId: id,
        title,
        before: null,
        after: after && { ...after },
        versionBefore: null,
        versionAfter: null,
        revertible: false,
      });

  const addHoliday = createGuardedAction({
    permission: "calendar.holidays",
    input: HolidayInputSchema,
    handler: async (input, _principal, audit) => ({
      id: await deps.store.saveHoliday(
        null,
        input,
        holidayAudit(audit, "CREATE", input.name, input),
      ),
    }),
  });

  const removeHoliday = createGuardedAction({
    permission: "calendar.holidays",
    input: z.object({ id: safeId }).strict(),
    handler: async ({ id }, _principal, audit) => ({
      id: await deps.store.saveHoliday(id, null, holidayAudit(audit, "DELETE", id, null)),
    }),
  });

  const entryAudit =
    (audit: AuditBuilder, action: "CREATE" | "DELETE", title: string, after: Snapshot | null) =>
    (id: string) =>
      audit({
        module: "calendar",
        action,
        resourceType: "calendar_entry",
        resourceId: id,
        title,
        before: null,
        after,
        versionBefore: null,
        versionAfter: null,
        revertible: false,
      });

  /** Unit scope: the unit's path (it must exist); region and chapter have none. */
  const pathOf = async (scope: string, scopeId: string | null): Promise<readonly string[]> => {
    if (scope !== "unit") return [];
    const path = await deps.unitPath(scopeId as string);
    if (!path) throw new RuleViolationError("Choose a unit of this board period.");
    return path;
  };

  const addEntry = createGuardedAction({
    permission: "calendar.edit",
    input: CalendarEntryInputSchema,
    resource: async (input) =>
      input.scope === "chapter"
        ? { chapterId: input.scopeId as string }
        : { orgUnitPath: await pathOf(input.scope, input.scopeId) },
    handler: async (input, _principal, audit) => {
      const fields = entryFields(input, await pathOf(input.scope, input.scopeId));
      return {
        id: await deps.store.saveEntry(
          null,
          fields,
          entryAudit(audit, "CREATE", input.title, {
            scope: input.scope,
            scopeId: input.scopeId,
            when: fields.day ?? (fields.startsAt as Date).toISOString(),
          }),
        ),
      };
    },
  });

  const removeEntry = createGuardedAction({
    permission: "calendar.edit",
    input: z.object({ id: safeId }).strict(),
    resource: async ({ id }) => {
      const entry = await deps.store.getEntry(id);
      if (!entry) throw new RuleViolationError("This entry does not exist.");
      return entryScope(entry);
    },
    handler: async ({ id }, _principal, audit) => ({
      id: await deps.store.saveEntry(id, null, entryAudit(audit, "DELETE", id, null)),
    }),
  });

  return { items, feedUrl, feed, revokeFeed, addHoliday, removeHoliday, addEntry, removeEntry };
}
