#!/usr/bin/env node
// Builds apps/web/src/lib/indonesia-regencies.json, the regency/city map of the Get Started "Home" scene:
//   { scale, provinces: { "Jawa Barat": { box: [x0, y0, x1, y1], items: [[regency, svgPath], ...] } } }
// Source: GADM 4 regency boundaries, e.g. Indonesia_cities.geojson from
// github.com/fahadh4ilyas/indonesia-geojson-archive. Names are matched to INDONESIA_PROVINCES (the members
// domain list) so the map picks exactly the values the profile stores; regencies created after GADM stay
// dropdown-only. Coordinates are lon/lat x SCALE (y flipped), simplified, as relative integer paths.
// Run: node scripts/build-indonesia-regencies.mjs path/to/Indonesia_cities.geojson
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCALE = 200; // 0.005 degree per unit
const TOLERANCE = 0.004; // degrees, Douglas-Peucker
const MIN_RING = 0.0003; // square degrees; each regency keeps at least its KEEP biggest rings
const KEEP = 8;

/** @type {Record<string, string>} GADM names that differ from the domain list (after normalising). */
const ALIASES = {
  "kabupaten kepulauan seribu": "kabupaten administrasi kepulauan seribu",
  "kota jakarta pusat": "kota administrasi jakarta pusat",
  "kota jakarta utara": "kota administrasi jakarta utara",
  "kota jakarta barat": "kota administrasi jakarta barat",
  "kota jakarta selatan": "kota administrasi jakarta selatan",
  "kota jakarta timur": "kota administrasi jakarta timur",
  "kabupaten tanjung jabung b": "kabupaten tanjung jabung barat",
  "kabupaten tanjung jabung t": "kabupaten tanjung jabung timur",
  "kabupaten pakpak barat": "kabupaten pakpak bharat",
  "kabupaten toba samosir": "kabupaten toba",
  "kabupaten maluku tenggara barat": "kabupaten kepulauan tanimbar",
  "kabupaten mamuju utara": "kabupaten pasangkayu",
  "kabupaten siau tagulandang biaro": "kabupaten kepulauan siau tagulandang biaro",
  "kabupaten pontianak": "kabupaten mempawah",
};

/** @param {string} type @param {string} name */
const keyOf = (type, name) => {
  const plain = name
    .replace(/^kota\s+/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const key = `${/kota/i.test(type) ? "kota" : "kabupaten"} ${plain}`;
  return ALIASES[key] ?? key;
};

// The domain list: province -> regencies, parsed from its source (a plain data file).
const source = readFileSync(
  resolve(root, "packages/domain/src/members/indonesia-regions.ts"),
  "utf8",
);
/** @type {Map<string, { province: string, name: string }>} */
const domain = new Map();
for (const block of source.matchAll(/name: "([^"]+)",\s*regencies: \[([^\]]*)\]/g)) {
  for (const regency of (block[2] ?? "").matchAll(/"([^"]+)"/g)) {
    const name = regency[1] ?? "";
    domain.set(name.toLowerCase(), { province: block[1] ?? "", name });
  }
}

/** Douglas-Peucker on [lon, lat] points; a closed ring is split at its farthest point first. @param {number[][]} pts @param {number} eps @returns {number[][]} */
function simplify(pts, eps) {
  if (pts.length < 4) return pts;
  const [fx = 0, fy = 0] = pts[0] ?? [];
  const [lx = 0, ly = 0] = pts[pts.length - 1] ?? [];
  if (fx === lx && fy === ly) {
    let far = 1;
    let max = 0;
    pts.forEach(([x = 0, y = 0], i) => {
      const d = Math.hypot(x - fx, y - fy);
      if (d > max) [max, far] = [d, i];
    });
    return [...simplify(pts.slice(0, far + 1), eps), ...simplify(pts.slice(far), eps).slice(1)];
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  /** @type {[number, number][]} */
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = /** @type {[number, number]} */ (stack.pop());
    const [ax = 0, ay = 0] = pts[a] ?? [];
    const [bx = 0, by = 0] = pts[b] ?? [];
    const len = Math.hypot(bx - ax, by - ay) || 1e-12;
    let far = -1;
    let max = 0;
    for (let i = a + 1; i < b; i++) {
      const [px = 0, py = 0] = pts[i] ?? [];
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > max) [max, far] = [d, i];
    }
    if (max > eps && far > 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** @param {number[][]} ring */
const area = (ring) => {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1 = 0, y1 = 0] = ring[i] ?? [];
    const [x2 = 0, y2 = 0] = ring[(i + 1) % ring.length] ?? [];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
};

const geo = JSON.parse(readFileSync(resolve(process.argv[2] ?? "", ""), "utf8"));
/** @type {Record<string, { box: number[], items: [string, string][] }>} */
const provinces = {};
let matched = 0;
for (const feature of geo.features) {
  const { TYPE_2: type = "", NAME_2: raw = "" } = feature.properties;
  if (!feature.geometry || !/kabupaten|kota/i.test(type)) continue; // lakes and reservoirs
  const hit = domain.get(keyOf(type, raw));
  if (!hit) continue;
  const polygons =
    feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;
  /** @type {number[][][]} */
  const rings = polygons.flatMap((/** @type {number[][][]} */ polygon) => polygon);
  const sorted = rings.map((ring) => ({ ring, size: area(ring) })).sort((a, b) => b.size - a.size);
  const kept = sorted.filter((r, i) => i < KEEP || r.size >= MIN_RING);
  let d = "";
  const box = provinces[hit.province]?.box ?? [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ring } of kept) {
    const pts = simplify(ring, TOLERANCE).map(([lon = 0, lat = 0]) => [
      Math.round(lon * SCALE),
      -Math.round(lat * SCALE),
    ]);
    const dedup = pts.filter(
      (p, i) => i === 0 || p[0] !== pts[i - 1]?.[0] || p[1] !== pts[i - 1]?.[1],
    );
    if (dedup.length < 3) continue;
    let [px = 0, py = 0] = dedup[0] ?? [];
    d += `M${px} ${py}`;
    for (const [x = 0, y = 0] of dedup.slice(1)) {
      d += `l${x - px} ${y - py}`;
      [px, py] = [x, y];
      box[0] = Math.min(box[0] ?? x, x);
      box[1] = Math.min(box[1] ?? y, y);
      box[2] = Math.max(box[2] ?? x, x);
      box[3] = Math.max(box[3] ?? y, y);
    }
    d += "z";
  }
  if (!d) continue;
  (provinces[hit.province] ??= { box, items: [] }).items.push([hit.name, d]);
  matched++;
}
writeFileSync(
  resolve(root, "apps/web/src/lib/indonesia-regencies.json"),
  JSON.stringify({ scale: SCALE, provinces }),
);
console.log(`${matched} of ${domain.size} regencies drawn`);
