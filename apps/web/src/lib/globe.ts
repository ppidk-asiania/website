/** Pure maths for the 3D globe on Home and About (drawn by components/globe.tsx). */
import { chapterRegion } from "@website/domain/organizations";

/** The order the camera visits the regions in, starting next door to Indonesia; the rest of the world last. */
const FLIGHT_ORDER = [
  "southeastAsia",
  "eastAsia",
  "southAsia",
  "middleAsia",
  "oceania",
  "others",
] as const;

/** The regions that have a PPI, each with its countries: `codes` are the active chapters' countries (the map's list). */
export function flightFor(codes: readonly string[]) {
  const unique = [...new Set(codes)];
  return FLIGHT_ORDER.map((region) => ({
    region,
    codes: unique.filter((code) => chapterRegion(code) === region),
  })).filter((stop) => stop.codes.length > 0);
}
type Flight = ReturnType<typeof flightFor>;

/** The home scroll story, one step per camera stop: the hero, each region then its countries, all, then the hand-off to the universe. */
export type Step =
  | { kind: "hero" | "overview" | "orbit" }
  | { kind: "region"; region: number }
  | { kind: "country"; region: number; code: string };

export const stepsFor = (flight: Flight): readonly Step[] => [
  { kind: "hero" },
  ...flight.flatMap((stop, region): Step[] => [
    { kind: "region", region },
    ...stop.codes.map((code): Step => ({ kind: "country", region, code })),
  ]),
  { kind: "overview" },
  { kind: "orbit" },
];

/** The steps the skip button is shown from (the first country, or the overview when there is none) and until (the hand-off). */
export function skipRange(steps: readonly Step[]): [number, number] {
  const from = steps.findIndex((step) => step.kind === "country");
  return [
    from === -1 ? steps.findIndex((step) => step.kind === "overview") : from,
    steps.length - 1,
  ];
}

/** 0–1 over the last scroll step (`s` = scroll steps passed, `last` = the final index): the globe shrinks onto the universe's core. */
export function handoff(s: number, last: number): number {
  const f = Math.min(1, Math.max(0, (s - (last - 1) - 0.2) / 0.6));
  return f * f * (3 - 2 * f);
}

/** Where the camera looks (degrees), how close it is, and how far down the screen the centre sits. */
export interface View {
  lon: number;
  lat: number;
  zoom: number;
  rise: number;
}

/** The home hero: rise above 1 puts the centre below the bottom edge, so well under half the globe shows. */
export const HERO: View = { lon: 112, lat: 4, zoom: 1.5, rise: 1.25 };
/** The whole region: Home's last step (where the globe flies into the sky) and the sign-in globe at rest. */
export const OVERVIEW: View = { lon: 110, lat: 12, zoom: 1, rise: 0.56 };

// The country map (@website/ui map-countries) is Mercator: x = SCALE·lon + X0, y = Y0 − SCALE·merc(lat).
const SCALE = 7.3352;
const X0 = -336.37;
const Y0 = 497.74;
const RAD = Math.PI / 180;

export function fromLonLat(lon: number, lat: number): [number, number] {
  return [SCALE * lon + X0, Y0 - (SCALE * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2))) / RAD];
}

export function toLonLat(x: number, y: number): [number, number] {
  const m = ((Y0 - y) / SCALE) * RAD;
  return [(x - X0) / SCALE, (2 * Math.atan(Math.exp(m)) - Math.PI / 2) / RAD];
}

/** A point on a sphere of radius r, turned so `view` faces the camera; y grows downward, z toward the viewer. */
export function orthographic(lon: number, lat: number, view: View, r = 1) {
  const l = (lon - view.lon) * RAD;
  const p = lat * RAD;
  const p0 = view.lat * RAD;
  return {
    x: r * Math.cos(p) * Math.sin(l),
    y: -r * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)),
    z: r * (Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)),
  };
}

/** n evenly spread points (Fibonacci sphere), as [lon, lat]. */
export function sphere(n: number): [number, number][] {
  const turn = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const lon = (((i * turn) / RAD) % 360) - 180;
    return [lon, Math.asin(y) / RAD];
  });
}

/** A point on the unit sphere (x towards 0°/0°, z north); also the sign-in sky's camera (night-sky.tsx). */
export function vector(lon: number, lat: number): [number, number, number] {
  return [
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ];
}

/** A great-circle flight from `from` to `to`, lifted off the surface (alt) the further it goes. */
export function arc(
  from: [number, number],
  to: [number, number],
  steps: number,
): { lon: number; lat: number; alt: number }[] {
  const a = vector(...from);
  const b = vector(...to);
  const angle = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const lift = 0.04 + (0.22 * angle) / Math.PI;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const wa = angle === 0 ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle);
    const wb = angle === 0 ? t : Math.sin(t * angle) / Math.sin(angle);
    const [x, y, z] = [0, 1, 2].map((k) => wa * (a[k] ?? 0) + wb * (b[k] ?? 0)) as [
      number,
      number,
      number,
    ];
    return {
      lon: Math.atan2(y, x) / RAD,
      lat: Math.atan2(z, Math.hypot(x, y)) / RAD,
      alt: Math.sin(Math.PI * t) * lift,
    };
  });
}

/** The camera at scroll `progress` (0–1) through `keys`: it rests near each key and eases between them. */
export function flightView(progress: number, keys: readonly View[]): { view: View; stop: number } {
  const segments = keys.length - 1;
  const s = Math.min(1, Math.max(0, progress)) * segments;
  const k = Math.min(Math.floor(s), segments - 1);
  const f = Math.min(1, Math.max(0, (s - k - 0.2) / 0.6));
  const e = f * f * (3 - 2 * f);
  const a = keys[k] as View;
  const b = keys[k + 1] as View;
  const mix = (from: number, to: number) => from + (to - from) * e;
  const turn = ((b.lon - a.lon + 540) % 360) - 180; // the short way round
  const view =
    e === 0
      ? a
      : e === 1
        ? b
        : {
            lon: a.lon + turn * e,
            lat: mix(a.lat, b.lat),
            zoom: mix(a.zoom, b.zoom),
            rise: mix(a.rise, b.rise),
          };
  return { view, stop: Math.round(s) };
}
