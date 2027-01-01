import type { Language } from "../i18n/dictionaries";

export function formatEventTime(date: Date, timeZone: string, language: Language): string {
  return new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

// The functions below take the dictionary's `locale`.
export function formatEventDate(date: Date, timeZone: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/** The day of an event, or its first to last day: "November 10 – 12, 2026". */
export function formatEventDays(
  startsAt: Date,
  endsAt: Date | null,
  timeZone: string,
  locale = "en-US",
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    month: "long",
    day: "numeric",
    year: "numeric",
  }).formatRange(startsAt, endsAt ?? startsAt);
}

/**
 * Home card date: "Apr 20 - 27" for a multi-day event, "Tue, Jun 16 at 1:00 PM" for a one-day one
 * (Indonesian: "20 - 27 Apr", "Sel, 16 Jun pukul 13.00").
 */
export function formatEventCardDate(
  startsAt: Date,
  endsAt: Date | null,
  timeZone: string,
  locale = "en-US",
): string {
  const indonesian = locale === "id-ID";
  const fmt = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(date);
  const day = { month: "short", day: "numeric" } as const;
  if (endsAt && fmt(endsAt, day) !== fmt(startsAt, day)) {
    const sameMonth = fmt(endsAt, { month: "short" }) === fmt(startsAt, { month: "short" });
    if (indonesian) {
      return `${fmt(startsAt, sameMonth ? { day: "numeric" } : day)} - ${fmt(endsAt, day)}`;
    }
    return `${fmt(startsAt, day)} - ${fmt(endsAt, sameMonth ? { day: "numeric" } : day)}`;
  }
  return `${fmt(startsAt, { weekday: "short", ...day })} ${indonesian ? "pukul" : "at"} ${fmt(startsAt, { hour: "numeric", minute: "2-digit" })}`;
}

export function cityOf(location: string): string {
  const city = location.split(",")[0] ?? "";
  return city
    .trim()
    .replace(/\s*\(.*\)\s*$/, "")
    .trim();
}

export function formatEventTimeRange(
  startsAt: Date,
  endsAt: Date | null,
  timeZone: string,
  locale = "en-US",
): string {
  const time = (date: Date) =>
    new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" }).format(date);
  const zone =
    new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "short" })
      .formatToParts(startsAt)
      .find((part) => part.type === "timeZoneName")?.value ?? timeZone;
  const range = endsAt ? `${time(startsAt)} - ${time(endsAt)}` : time(startsAt);
  return `${range} (${zone})`;
}
