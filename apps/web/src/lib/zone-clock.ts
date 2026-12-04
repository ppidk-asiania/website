/** Time zone maths for the Get Started clock: zones grouped by offset, and where each stop sits on the dial. */

const SWEEP = 300; // degrees the dial covers: -150 (west) to +150 (east), the gap is at the bottom

/** "GMT+05:30" -> 330 minutes. */
export function parseOffset(text: string): number {
  const match = /GMT(?:([+\-−])(\d{1,2})(?::(\d{2}))?)?/.exec(text);
  if (!match?.[1]) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "+" ? minutes : -minutes;
}

export function offsetMinutes(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName");
  return parseOffset(parts?.value ?? "GMT");
}

/** 420 -> "GMT+7", 345 -> "GMT+5:45". */
export function gmtLabel(minutes: number): string {
  if (minutes === 0) return "GMT";
  const abs = Math.abs(minutes);
  const rest = abs % 60 === 0 ? "" : `:${String(abs % 60).padStart(2, "0")}`;
  return `GMT${minutes < 0 ? "−" : "+"}${Math.floor(abs / 60)}${rest}`;
}

export interface ZoneGroup {
  readonly offset: number;
  readonly zones: string[];
}

/** The zones that share an offset right now, west to east. */
export function groupZones(zones: readonly string[], at: Date): ZoneGroup[] {
  const byOffset = new Map<number, string[]>();
  for (const zone of zones) {
    const offset = offsetMinutes(zone, at);
    byOffset.set(offset, [...(byOffset.get(offset) ?? []), zone]);
  }
  return [...byOffset]
    .sort(([a], [b]) => a - b)
    .map(([offset, list]) => ({ offset, zones: list.sort() }));
}

/** Where stop `index` of `count` sits: 0 degrees is straight up, negative is left. */
export const angleOf = (index: number, count: number): number =>
  count <= 1 ? 0 : -SWEEP / 2 + (index / (count - 1)) * SWEEP;

/** The stop nearest to a hand pointing at `angle` (clamped to the dial). */
export function indexAtAngle(angle: number, count: number): number {
  if (count <= 1) return 0;
  const clamped = Math.min(SWEEP / 2, Math.max(-SWEEP / 2, angle));
  return Math.round(((clamped + SWEEP / 2) / SWEEP) * (count - 1));
}

/** Hours, minutes and seconds on the wall clock of `zone`. */
export function clockTime(zone: string, at: Date): { h: number; m: number; s: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { h: get("hour"), m: get("minute"), s: get("second") };
}
