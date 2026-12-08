import { z } from "zod";
import { safeId, safeText } from "@website/security/validation";
import { FeaturedImageSchema, type FeaturedImage } from "../content";
import { TimezoneSchema } from "../members/profile";
import { isValidSlug, RuleViolationError, type EntityMeta } from "../shared";

export interface Country extends EntityMeta {
  readonly code: string;
  readonly name: string;
}

export interface SocialLink {
  readonly label: string;
  readonly url: string;
}

export const CHAPTER_RISKS = ["none", "needs_checking", "at_risk"] as const;
export type ChapterRisk = (typeof CHAPTER_RISKS)[number];

export const CHAPTER_REGIONS = [
  "oceania",
  "southeastAsia",
  "eastAsia",
  "southAsia",
  "middleAsia",
  "others",
] as const;
export type ChapterRegion = (typeof CHAPTER_REGIONS)[number];

const REGION_COUNTRIES: Readonly<Record<Exclude<ChapterRegion, "others">, string>> = {
  oceania: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TO TV VU WF WS",
  southeastAsia: "BN ID KH LA MM MY PH SG TH TL VN",
  eastAsia: "CN HK JP KP KR MN MO TW",
  southAsia: "AF BD BT IN IR LK MV NP PK",
  middleAsia: "KG KZ TJ TM UZ",
};

export function chapterRegion(countryCode: string): ChapterRegion {
  const found = Object.entries(REGION_COUNTRIES).find(([, codes]) =>
    codes.split(" ").includes(countryCode),
  );
  return (found?.[0] as ChapterRegion | undefined) ?? "others";
}

/** How the scheduled import reads a PPI's events: a calendar (.ics) or the PPI Tiongkok page. */
export const EVENT_FEED_TYPES = ["ics", "next-page"] as const;
export type EventFeedType = (typeof EVENT_FEED_TYPES)[number];

/**
 * An address the server may fetch on its own: https on the default port, a public host name
 * (no IP literal, no single-label or local name), no user info.
 */
export function isFetchableFeedUrl(value: string): boolean {
  // The authority may not hold user info ("@") or a port / IPv6 literal (":").
  const host = /^https:\/\/([^/?#@:\s]+)(?:[/?#]\S*)?$/i.exec(value)?.[1]?.toLowerCase();
  return (
    host !== undefined &&
    host.includes(".") &&
    !/^[\d.]+$/.test(host) &&
    !/\.(localhost|local|internal)\.?$/.test(host)
  );
}

export interface Chapter extends EntityMeta {
  readonly slug: string;
  readonly name: string;
  readonly countryCode: string;
  readonly active: boolean;
  readonly timezone: string;
  readonly logo: FeaturedImage | null;
  readonly contactName: string;
  readonly contactPublic: string;
  readonly description: string;
  readonly role: string | null;
  readonly phone: string | null;
  readonly website: string | null;
  readonly email: string | null;
  readonly instagram: string | null;
  readonly facebook: string | null;
  readonly x: string | null;
  readonly youtube: string | null;
  readonly linkedin: string | null;
  readonly socials: readonly SocialLink[];
  readonly scenery: FeaturedImage | null;
  readonly memberCount: number;
  readonly conditions: readonly string[];
  readonly risk: ChapterRisk;
  /** Where the daily import reads this PPI's events; null = none. */
  readonly eventsFeedUrl: string | null;
  readonly eventsFeedType: EventFeedType;
}

const ISO_ALPHA2 = /^[A-Z]{2}$/;
export function isValidCountryCode(code: string): boolean {
  return ISO_ALPHA2.test(code);
}

const optionalText = (max: number) => safeText(max, { allowEmpty: true });
const httpLink = z
  .string()
  .trim()
  .max(2000)
  .regex(/^https?:\/\/\S+$/i, "Use an http(s):// link.");
const optionalLink = z.union([z.literal(""), httpLink]).transform((v) => v || null);

export const ChapterInputSchema = z
  .object({
    name: safeText(120).pipe(z.string().min(3, "Enter the chapter name.")),
    countryCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isValidCountryCode, "Use the 2-letter ISO country code, e.g. JP."),
    timezone: TimezoneSchema,
    logo: FeaturedImageSchema.nullable(),
    contactName: optionalText(120),
    contactPublic: optionalText(200),
    description: optionalText(2000),
    role: optionalText(120).transform((v) => v || null),
    phone: optionalText(40).transform((v) => v || null),
    website: optionalLink,
    email: z
      .union([z.literal(""), z.email("Enter a valid e-mail address.").max(254)])
      .transform((v) => v || null),
    instagram: optionalText(100).transform((v) => v || null),
    facebook: optionalLink.default(null),
    x: optionalLink.default(null),
    youtube: optionalLink.default(null),
    linkedin: optionalLink.default(null),
    socials: z
      .array(z.object({ label: safeText(40), url: httpLink }).strict())
      .max(2, "At most 2 other links."),
    scenery: FeaturedImageSchema.nullable().default(null),
    slug: z
      .string()
      .trim()
      .max(120)
      .refine((s) => s === "" || isValidSlug(s), "Use lower-case letters, numbers and dashes."),
    memberCount: z.number().int().min(0).max(1_000_000).default(0),
    conditions: z
      .array(safeText(160).pipe(z.string().min(2, "Write the condition or remove it.")))
      .max(5, "At most 5 conditions.")
      .default([]),
    risk: z.enum(CHAPTER_RISKS).default("none"),
    eventsFeedUrl: z
      .union([
        z.literal(""),
        z
          .string()
          .trim()
          .max(2000)
          .refine(isFetchableFeedUrl, "Use a public https:// address (no IP address or port)."),
      ])
      .transform((v) => v || null)
      .default(null),
    eventsFeedType: z.enum(EVENT_FEED_TYPES).default("ics"),
  })
  .strict();
export type ChapterInput = z.infer<typeof ChapterInputSchema>;

export interface PublicChapter {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly countryCode: string;
  readonly region: ChapterRegion;
  readonly active: boolean;
  readonly timezone: string;
  readonly logo: FeaturedImage | null;
  readonly contactName: string;
  readonly contactPublic: string;
  readonly description: string;
  readonly role: string | null;
  readonly phone: string | null;
  readonly website: string | null;
  readonly email: string | null;
  readonly instagram: string | null;
  readonly facebook: string | null;
  readonly x: string | null;
  readonly youtube: string | null;
  readonly linkedin: string | null;
  readonly socials: readonly SocialLink[];
  readonly scenery: FeaturedImage | null;
}

export function toPublicChapter(c: Chapter): PublicChapter {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    countryCode: c.countryCode,
    region: chapterRegion(c.countryCode),
    active: c.active,
    timezone: c.timezone,
    logo: c.logo,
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
    socials: c.socials,
    scenery: c.scenery,
  };
}

export interface ChapterReader {
  listActive(): Promise<Chapter[]>;
  findBySlug(slug: string): Promise<Chapter | null>;
}

export const PERIOD_STATUSES = ["draft", "active", "archived"] as const;
export type PeriodStatus = (typeof PERIOD_STATUSES)[number];

export const DEFAULT_CORE_LABEL = "Bapelha Inti";

export interface PeriodDesk {
  readonly title: string;
  readonly orgUnitId: string | null;
}
export interface PeriodDesks {
  readonly coordinator: PeriodDesk;
  readonly signer: PeriodDesk;
}
export type PeriodDeskKey = keyof PeriodDesks;

/** An empty title means the default: the title of the desk's default unit type. */
export const DEFAULT_PERIOD_DESKS: PeriodDesks = {
  coordinator: { title: "", orgUnitId: null },
  signer: { title: "", orgUnitId: null },
};
const DEFAULT_DESK_TITLES: Readonly<Record<PeriodDeskKey, string>> = {
  coordinator: "Sekretaris Jenderal",
  signer: "Sekretaris Eksekutif",
};

export const deskTitle = (
  period: { readonly desks: PeriodDesks } | null | undefined,
  desk: PeriodDeskKey,
): string => period?.desks[desk].title.trim() || DEFAULT_DESK_TITLES[desk];

export interface Period extends EntityMeta {
  readonly name: string;
  readonly cabinet: string;
  readonly coreLabel: string;
  readonly desks: PeriodDesks;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly vision: string;
  readonly mission: string;
  readonly lpjDeadlineDays: number;
  readonly status: PeriodStatus;
}

export function periodDatesFromName(name: string): { startsOn: string; endsOn: string } | null {
  const match = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(name.trim());
  if (!match || Number(match[2]) <= Number(match[1])) return null;
  return { startsOn: `${match[1]}-01-01`, endsOn: `${match[2]}-12-31` };
}

export const PeriodFormSchema = z
  .object({
    name: safeText(40).refine(
      (name) => periodDatesFromName(name) !== null,
      "Write the years of the period, e.g. 2026-2027.",
    ),
    cabinet: safeText(120).pipe(z.string().min(2, "Enter the cabinet name.")),
    coreLabel: safeText(80)
      .pipe(z.string().min(2, "Enter the core group's name."))
      .default(DEFAULT_CORE_LABEL),
    coordinatorTitle: safeText(80, { allowEmpty: true }).default(""),
    signerTitle: safeText(80, { allowEmpty: true }).default(""),
  })
  .strict();

export const canChangePeriod = (status: PeriodStatus): boolean => status !== "archived";
export const canDeletePeriod = (status: PeriodStatus): boolean => status !== "active";
export const canActivatePeriod = (status: PeriodStatus): boolean => status === "draft";

export const ORG_UNIT_TYPES = [
  "sekretaris_jenderal",
  "wakil_sekretaris_jenderal",
  "sekretaris_eksekutif",
  "wakil_sekretaris_eksekutif",
  "bendahara",
  "wakil_bendahara",
  "direktorat",
  "biro",
  "bidang",
  "divisi",
  "staf",
] as const;
export type OrgUnitType = (typeof ORG_UNIT_TYPES)[number];

export const CORE_UNIT_TYPES = [
  "sekretaris_jenderal",
  "wakil_sekretaris_jenderal",
  "sekretaris_eksekutif",
  "wakil_sekretaris_eksekutif",
  "bendahara",
  "wakil_bendahara",
] as const satisfies readonly OrgUnitType[];
export type CoreUnitType = (typeof CORE_UNIT_TYPES)[number];
/** The roles in a directorate's or a bureau's team; a division also has Staff. Kepala is the head. */
export const UNIT_ROLES = ["Kepala", "Wakil Kepala", "Sekretaris", "Bendahara"] as const;
export const DIVISION_ROLES = [...UNIT_ROLES, "Staff"] as const;
const HEAD_ROLE = UNIT_ROLES[0];

/** The stored (short) roles in English, for the titles on the public unit page. */
const ENGLISH_ROLES: Record<string, string> = {
  Kepala: "Head",
  "Wakil Kepala": "Deputy Head",
  Sekretaris: "Secretary",
  Bendahara: "Treasurer",
  Staff: "Staff",
};

/**
 * The full title shown on the public unit page, always in English: "Director of Komunikasi Digital",
 * "Secretary of Bureau Media", "Staff of Bidang Audit". The stored role stays short (Kepala, Wakil Kepala,
 * Sekretaris, Bendahara, Staff).
 */
export function roleTitle(role: string, unit: { type: OrgUnitType; name: string }): string {
  const english = ENGLISH_ROLES[role] ?? role;
  if (unit.type === "direktorat") {
    if (role === "Kepala") return `Director of ${unit.name}`;
    if (role === "Wakil Kepala") return `Deputy Director of ${unit.name}`;
    return `${english} of Directorate ${unit.name}`;
  }
  return unit.type === "biro" ? `${english} of Bureau ${unit.name}` : role;
}
export const divisionRoleTitle = (role: string, divisionName: string): string =>
  `${ENGLISH_ROLES[role] ?? role} of Bidang ${divisionName}`;

/** A core unit is named by its type; its person (one photo and name) is what the unit page edits. */
export const CORE_UNIT_NAMES: Readonly<Record<CoreUnitType, string>> = {
  sekretaris_jenderal: "Sekretaris Jenderal",
  wakil_sekretaris_jenderal: "Wakil Sekretaris Jenderal",
  sekretaris_eksekutif: "Sekretaris Eksekutif",
  wakil_sekretaris_eksekutif: "Wakil Sekretaris Eksekutif",
  bendahara: "Bendahara Eksekutif",
  wakil_bendahara: "Wakil Bendahara Eksekutif",
};
/** What a unit can be saved as. Bidang, divisi and staf are legacy: still readable, not selectable. */
export const ORG_UNIT_INPUT_TYPES = [...CORE_UNIT_TYPES, "direktorat", "biro"] as const;

export const UnitMemberSchema = z
  .object({
    name: safeText(120).pipe(z.string().min(2, "Enter the member's name.")),
    role: safeText(120).pipe(z.string().min(2, "Enter the member's role.")),
    head: z.boolean(),
    photo: FeaturedImageSchema.nullable(),
    /** The PPI Country the person comes from (a chapter id), shown on the public unit page. */
    chapterId: safeId.nullable().default(null),
    /** The account this person is: name and PPI Country follow it (the server re-reads them on every save). */
    userId: safeId.nullable().default(null),
  })
  .strict();
export type UnitMember = z.infer<typeof UnitMemberSchema>;

export const UnitDivisionSchema = z
  .object({
    name: safeText(120).pipe(z.string().min(2, "Enter the division name.")),
    members: z.array(UnitMemberSchema).max(50, "At most 50 members in a division."),
  })
  .strict();
export type UnitDivision = z.infer<typeof UnitDivisionSchema>;

export interface OrgUnit extends EntityMeta {
  readonly periodId: string;
  readonly parentId: string | null;
  readonly path: readonly string[];
  readonly name: string;
  readonly code: string;
  readonly type: OrgUnitType;
  readonly description: string;
  readonly sort: number;
  readonly active: boolean;
  readonly members: readonly UnitMember[];
  readonly divisions: readonly UnitDivision[];
  /** Roles a seat of this unit gives; beats `settings/appointmentRoles` (step 10.2). */
  readonly roleMap?: UnitRoleMap;
}

/** What the public About chart may show of a unit: where it sits and what it is called, never its people. */
export interface PublicOrgUnit {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly type: OrgUnitType;
}

/** A person as the public unit page shows them: picture, name, role and PPI Country. */
export interface PublicUnitMember {
  readonly name: string;
  readonly role: string;
  readonly photo: FeaturedImage | null;
  readonly chapterId: string | null;
}
export interface PublicUnitPage {
  readonly id: string;
  readonly name: string;
  readonly type: OrgUnitType;
  readonly members: readonly PublicUnitMember[];
  readonly divisions: readonly {
    readonly name: string;
    readonly members: readonly PublicUnitMember[];
  }[];
}

export const unitPeopleCount = (unit: Pick<OrgUnit, "members" | "divisions">): number =>
  unit.members.length + unit.divisions.reduce((sum, d) => sum + d.members.length, 0);

export const OrgUnitInputSchema = z
  .object({
    periodId: safeId,
    parentId: safeId.nullable(),
    name: safeText(120).pipe(z.string().min(2, "Enter the unit name.")),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9](?:[A-Z0-9-]{0,15})$/, "Use up to 16 letters, numbers and dashes."),
    type: z.enum(ORG_UNIT_INPUT_TYPES),
    description: safeText(2000, { multiline: true, allowEmpty: true }),
    sort: z.number().int().min(0).max(999),
    active: z.boolean(),
    members: z.array(UnitMemberSchema).max(50, "At most 50 core members.").default([]),
    divisions: z.array(UnitDivisionSchema).max(30, "At most 30 divisions.").default([]),
  })
  .strict()
  .superRefine((unit, ctx) => {
    if (!isCoreUnit(unit.type)) {
      const badRole = (roles: readonly string[], role: string) => !roles.includes(role);
      unit.members.forEach((m, i) => {
        if (badRole(UNIT_ROLES, m.role)) {
          ctx.addIssue({ code: "custom", path: ["members", i, "role"], message: "Choose a role." });
        }
      });
      unit.divisions.forEach((d, i) =>
        d.members.forEach((m, j) => {
          if (badRole(DIVISION_ROLES, m.role)) {
            ctx.addIssue({
              code: "custom",
              path: ["divisions", i, "members", j, "role"],
              message: "Choose a role.",
            });
          }
        }),
      );
      return;
    }
    if (unit.members.length > 1) {
      ctx.addIssue({ code: "custom", path: ["members"], message: "A core unit has one person." });
    }
    if (unit.divisions.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["divisions"],
        message: "A core unit has no divisions.",
      });
    }
  });
export type OrgUnitInput = z.infer<typeof OrgUnitInputSchema>;

/**
 * A core unit is named by its type and its person is its head; in a directorate or a bureau only
 * Kepala is a head. Whatever the form sent.
 */
export function normalizeOrgUnit(unit: OrgUnitInput): OrgUnitInput {
  if (!isCoreUnit(unit.type)) {
    const head = (m: UnitMember): UnitMember => ({ ...m, head: m.role === HEAD_ROLE });
    return {
      ...unit,
      members: unit.members.map(head),
      divisions: unit.divisions.map((d) => ({ ...d, members: d.members.map(head) })),
    };
  }
  const name = CORE_UNIT_NAMES[unit.type];
  return { ...unit, name, members: unit.members.map((m) => ({ ...m, role: name, head: true })) };
}

export const ORG_UNIT_MOVE_LIMIT = 400;

export const orgUnitPath = (unit: Pick<OrgUnit, "id" | "path">): string[] => [
  ...unit.path,
  unit.id,
];

export function placeOrgUnit(
  periodId: string,
  period: Pick<Period, "status"> | null,
  parentId: string | null,
  parent: OrgUnit | null,
): string[] {
  if (!period) throw new RuleViolationError("Choose a period first.");
  if (!canChangePeriod(period.status)) {
    throw new RuleViolationError("This period is archived; its structure can no longer change.");
  }
  if (parentId === null) return [];
  if (!parent || parent.deletedAt || parent.periodId !== periodId) {
    throw new RuleViolationError("The parent unit does not exist in this period.");
  }
  return orgUnitPath(parent);
}

export function assertNoCycle(unitId: string, parent: Pick<OrgUnit, "id" | "path"> | null): void {
  if (parent && orgUnitPath(parent).includes(unitId)) {
    throw new RuleViolationError("A unit cannot be moved inside itself or one of its units.");
  }
}

export const movedPath = (
  path: readonly string[],
  unitId: string,
  unitPath: readonly string[],
): string[] => [...unitPath, unitId, ...path.slice(path.indexOf(unitId) + 1)];

/** Siblings go by the rank of their type (Sekjen first, then the other core units, directorates, bureaus ...), then `sort`, then name. */
export function inTreeOrder<
  T extends Pick<OrgUnit, "id" | "parentId" | "sort" | "name"> & { readonly type?: OrgUnitType },
>(units: readonly T[]): T[] {
  const rank = (u: T) => (u.type ? ORG_UNIT_TYPES.indexOf(u.type) : 0);
  const ids = new Set(units.map((u) => u.id));
  const children = new Map<string | null, T[]>();
  for (const unit of units) {
    const key = unit.parentId !== null && ids.has(unit.parentId) ? unit.parentId : null;
    children.set(key, [...(children.get(key) ?? []), unit]);
  }
  const ordered: T[] = [];
  const visit = (parentId: string | null) => {
    const siblings = [...(children.get(parentId) ?? [])].sort(
      (a, b) => rank(a) - rank(b) || a.sort - b.sort || a.name.localeCompare(b.name),
    );
    for (const unit of siblings) {
      ordered.push(unit);
      visit(unit.id);
    }
  };
  visit(null);
  return ordered;
}

export const APPOINTMENT_SEATS = [
  "head",
  "deputy_head",
  "secretary",
  "treasurer",
  "member",
] as const;
export type AppointmentSeat = (typeof APPOINTMENT_SEATS)[number];

export const SEAT_WORDS: Readonly<Record<AppointmentSeat, string>> = {
  head: "Kepala",
  deputy_head: "Wakil Kepala",
  secretary: "Sekretaris",
  treasurer: "Bendahara",
  member: "Anggota",
};
const UNIT_TYPE_WORDS: Record<Exclude<OrgUnitType, CoreUnitType>, string> = {
  direktorat: "Direktorat",
  biro: "Biro",
  bidang: "Bidang",
  divisi: "Divisi",
  staf: "Staf",
};

/** "Kepala Bidang Desain", never "Kepala Bidang Bidang Desain"; a core unit is its own seat. */
export function seatLabel(seat: AppointmentSeat, unit: Pick<OrgUnit, "name" | "type">): string {
  if (isCoreUnit(unit.type)) return unit.name;
  const word = UNIT_TYPE_WORDS[unit.type];
  const named = new RegExp(`^${word}\\b`, "i").test(unit.name) ? unit.name : `${word} ${unit.name}`;
  return `${SEAT_WORDS[seat]} ${named.trim()}`;
}

const isCoreUnit = (type: OrgUnitType): type is CoreUnitType =>
  (CORE_UNIT_TYPES as readonly OrgUnitType[]).includes(type);

/** A core unit keeps exactly one seat (the unit is the seat). */
export const seatsFor = (unit: Pick<OrgUnit, "type">): readonly AppointmentSeat[] =>
  isCoreUnit(unit.type) ? ["head"] : APPOINTMENT_SEATS;

export const UnitRoleMapSchema = z
  .object(
    Object.fromEntries(
      APPOINTMENT_SEATS.map((seat) => [
        seat,
        z
          .object({ roleId: safeId, scope: z.enum(["global", "unit"]) })
          .strict()
          .optional(),
      ]),
    ),
  )
  .strict();
export type UnitRoleMap = Partial<
  Record<AppointmentSeat, { readonly roleId: string; readonly scope: "global" | "unit" }>
>;

export const AppointmentRoleMapSchema = z
  .object({
    officer: safeId,
    unitHead: safeId,
    unitSecretary: safeId,
    core: z.object(Object.fromEntries(CORE_UNIT_TYPES.map((t) => [t, safeId]))).strict(),
  })
  .strict();
export type AppointmentRoleMap = {
  readonly officer: string;
  readonly unitHead: string;
  readonly unitSecretary: string;
  readonly core: Readonly<Record<CoreUnitType, string>>;
};

export const SUGGESTED_APPOINTMENT_ROLES: AppointmentRoleMap = {
  officer: "officer",
  unitHead: "director",
  unitSecretary: "directorate_secretary",
  core: {
    // Role ids are data and did not move: people and powers stayed, only the names changed.
    sekretaris_jenderal: "coordinator",
    wakil_sekretaris_jenderal: "coordinator",
    sekretaris_eksekutif: "secretary_general",
    wakil_sekretaris_eksekutif: "secretary_general",
    bendahara: "treasurer",
    wakil_bendahara: "treasurer",
  },
};

export const APPOINTMENT_STATUSES = ["active", "ended", "revoked"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface Appointment extends EntityMeta {
  readonly userId: string;
  readonly name: string;
  readonly periodId: string;
  readonly orgUnitId: string;
  readonly seat: AppointmentSeat;
  readonly title: string;
  readonly status: AppointmentStatus;
  readonly startsOn: string;
  readonly endsOn: string | null;
}

export const AppointmentInputSchema = z
  .object({
    email: z.email("Enter the person's account e-mail.").max(254),
    orgUnitId: safeId,
    seat: z.enum(APPOINTMENT_SEATS),
    title: safeText(120).pipe(z.string().min(2, "Enter the title of the seat.")),
  })
  .strict();

export interface DerivedAssignment {
  readonly roleId: string;
  readonly scope:
    { readonly type: "global" } | { readonly type: "orgUnit"; readonly orgUnitId: string };
}

export function derivedAssignments(
  seat: AppointmentSeat,
  unit: Pick<OrgUnit, "id" | "type" | "roleMap">,
  map: AppointmentRoleMap,
): DerivedAssignment[] {
  const officer: DerivedAssignment = { roleId: map.officer, scope: { type: "global" } };
  const forUnit = (roleId: string): DerivedAssignment => ({
    roleId,
    scope: { type: "orgUnit", orgUnitId: unit.id },
  });
  const mapped = unit.roleMap?.[seat];
  if (mapped)
    return [
      officer,
      mapped.scope === "global"
        ? { roleId: mapped.roleId, scope: { type: "global" } }
        : forUnit(mapped.roleId),
    ];
  if (isCoreUnit(unit.type)) {
    return seat === "head"
      ? [officer, { roleId: map.core[unit.type], scope: { type: "global" } }]
      : [officer];
  }
  if (seat === "head") return [officer, forUnit(map.unitHead)];
  if (seat === "secretary") return [officer, forUnit(map.unitSecretary)];
  return [officer];
}
export * from "./chapter-records";

export interface ActiveSeat {
  readonly orgUnitId: string;
  readonly orgUnitPath: readonly string[];
  readonly unitType: OrgUnitType;
  readonly seat: AppointmentSeat;
}

/** Block N: the seats an account holds in the active period (ended, other-period and unit-less ones drop out). */
export function activeSeats(
  appointments: readonly Pick<Appointment, "orgUnitId" | "seat" | "status" | "periodId">[],
  units: ReadonlyMap<string, Pick<OrgUnit, "path" | "type">>,
  periodId: string | undefined,
): ActiveSeat[] {
  return appointments.flatMap((a) => {
    const unit = units.get(a.orgUnitId);
    return unit && a.status === "active" && a.periodId === periodId
      ? [
          {
            orgUnitId: a.orgUnitId,
            orgUnitPath: [...unit.path, a.orgUnitId],
            unitType: unit.type,
            seat: a.seat,
          },
        ]
      : [];
  });
}
export * from "./documents";
export * from "./unit-documents";
export * from "./sponsors";
export * from "./donations";
