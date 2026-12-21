"use client";

import { useEffect, useRef } from "react";
import {
  arc,
  flightFor,
  flightView,
  fromLonLat,
  handoff,
  HERO,
  skipRange,
  orthographic,
  OVERVIEW,
  sphere,
  stepsFor,
  toLonLat,
  type View,
} from "@/lib/globe";
import { COUNTRIES as PPI } from "@/lib/ppi-countries";
import { satellite } from "@/lib/satellite";
import { nightSky } from "@/components/night-sky";

const JAKARTA: [number, number] = [106.8, -6.2]; // every flight arc starts here
const HALF: View = { lon: 110, lat: 12 - 30, zoom: 1.2, rise: 1 }; // --globe-half: centre on the bottom edge, the region half way up
const SMALL = 10; // the globe's radius (px) once it has shrunk onto the constellation's brightest star in Home's sky
const MASK = 0.5; // land mask resolution, map units → pixels

interface Dot {
  lon: number;
  lat: number;
  kind: number; // 0 other land, 1 a PPI country, 2 Indonesia, 3 ocean
  code?: string; // the country of a kind 1 or 2 dot, so the highlighted one can shine
}

/**
 * A dotted 3D globe of Asia-Oceania (land from the country map) with flight arcs from Jakarta to
 * every PPI country; drag it with the mouse to turn it. With `flight` it is the home page's
 * scroll story (`stepsFor`) across the closest `section`: the hero view, then each region and each of
 * its countries, then all of them. It sets `--flight-hero` / `--flight-list` (0–1) and
 * `data-chapter` on that section, `is-active` on the `.home-flight__stop` of the region in view,
 * and `--card-t` (scroll position around its step, −1.6…1.6) / `--card-o` (opacity) on each
 * `.home-flight__cards[data-step]` (styles: globals.css). The flight plays on every device, reduced motion too.
 * Without `flight` (the sign-in pages) it turns by mouse or touch. Until the first click or tap it flies and
 * zooms to one country after another every 5 s and names it; then a click or tap on a pin flies there, and
 * one on empty sea back out to the whole region. The mouse alone names a pin without moving the camera.
 * Layout from CSS: `--globe-x` puts the globe's centre across the canvas (a fraction, default 0.5) and sizes it
 * for the widest strip around that centre; `--globe-half: 1` shows only its top half, where the chosen
 * country turns to the middle, with no zoom. Behind it, in the same canvas and frame, the 3D night sky
 * (night-sky.tsx) turns with its camera.
 */
export function Globe({
  flight = false,
  codes,
}: {
  flight?: boolean;
  /** The countries of the active PPI chapters, the same list as the map page. */
  codes: readonly string[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const section = canvas?.closest("section");
    if (!canvas || !ctx || !section) return;
    const css = getComputedStyle(canvas);
    const [gold, rose, halo, white, black, crimson] = [
      "--color-brand-400",
      "--color-brand-200",
      "--color-white",
      "--color-brand-50",
      "--color-black",
      "--color-brand-600",
    ].map((name) => css.getPropertyValue(name).trim()) as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const sky = flight ? null : nightSky(ctx, [white, gold, rose, crimson]); // Home has the universe behind it
    const stops = flightFor(codes);
    const steps = stepsFor(stops);
    const [skipFrom, skipTo] = skipRange(steps);
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    // Home's flight is a scroll animation and plays on every device; only the sign-in globe stays still for reduced motion
    const calmNow = () => !flight && still.matches;
    let dots: Dot[] = [];
    let pins: { lon: number; lat: number; region: number; code: string }[] = [];
    let arcs: { region: number; code: string; points: ReturnType<typeof arc> }[] = [];
    let keys: View[] = steps.map(() => HERO);
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = true;
    let lastVars = "";
    let zoomNow = 1;
    const drag = { lon: 0, lat: 0, x: 0, y: 0, on: false };
    const font = `600 13px ${css.fontFamily}`;
    let picked: string | undefined; // without flight: the pin clicked or tapped ("" for empty sea); unset: the tour
    let hovered = ""; // without flight: the country under the mouse, named only
    let cam: View = OVERVIEW; // without flight: the camera, gliding towards the chosen country
    let aim: string | undefined; // without flight: the country the camera last set out for
    let gx = 0.5; // --globe-x
    let lift = 0; // --globe-lift: how far up (a fraction of the height) the globe sits
    let half = false; // --globe-half
    const tap = { x: 0, y: 0 }; // where the pointer went down, to tell a click from a drag
    let spots: { x: number; y: number; code: string }[] = []; // the pins on screen in the last frame

    function stamp(x: number, y: number, radius: number, color: string, alpha: number) {
      if (!ctx) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    /** Land dots from the country outlines, drawn once into small masks and sampled on a sphere. */
    async function load() {
      const [{ COUNTRIES, MAP_BOUNDS }, { countryBox }] = await Promise.all([
        import("@website/ui/map-countries"),
        import("@website/ui/map-view"),
      ]);
      const w = Math.ceil(MAP_BOUNDS.w * MASK);
      const h = Math.ceil(MAP_BOUNDS.h * MASK);
      const mask = (codes: (code: string) => boolean) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const m = c.getContext("2d", { willReadFrequently: true });
        if (!m) return new Uint8ClampedArray(w * h * 4);
        m.setTransform(MASK, 0, 0, MASK, -MAP_BOUNDS.x * MASK, -MAP_BOUNDS.y * MASK);
        m.fillStyle = white;
        for (const country of COUNTRIES) if (codes(country.code)) m.fill(new Path2D(country.d));
        return m.getImageData(0, 0, w, h).data;
      };
      const masks = [mask(() => true), mask((c) => codes.includes(c)), mask((c) => c === "ID")];
      const own = codes.map((code) => [code, mask((c) => c === code)] as const);
      // a phone's globe is about 0.6x as wide as a laptop's, so a third of the points keeps the same dot spacing
      // there, and each frame projects and draws a third as many dots
      const points = matchMedia("(max-width: 48rem)").matches ? 60000 : 160000;
      dots = sphere(points).flatMap(([lon, lat], i): Dot[] => {
        const east = lon < -30 ? lon + 360 : lon; // the Pacific past 180° stays on the map's right
        const [x, y] = fromLonLat(east, Math.max(-80, Math.min(80, lat)));
        const px = Math.floor((x - MAP_BOUNDS.x) * MASK);
        const py = Math.floor((y - MAP_BOUNDS.y) * MASK);
        const at = (py * w + px) * 4 + 3;
        const inside = px >= 0 && py >= 0 && px < w && py < h;
        if (inside && (masks[0]?.[at] ?? 0) > 0) {
          const kind = (masks[2]?.[at] ?? 0) > 0 ? 2 : (masks[1]?.[at] ?? 0) > 0 ? 1 : 0;
          const code = kind === 2 ? "ID" : own.find(([, m]) => (m[at] ?? 0) > 0)?.[0];
          return [{ lon, lat, kind, ...(code && { code }) }];
        }
        return i % 11 === 0 ? [{ lon, lat, kind: 3 }] : [];
      });
      pins = stops.flatMap((stop, region) =>
        stop.codes.flatMap((code) => {
          const box = countryBox(code);
          if (!box) return [];
          const [lon, lat] = toLonLat(box.x + box.width / 2, box.y + box.height / 2);
          return [{ lon, lat, region, code }];
        }),
      );
      arcs = pins.map((pin) => ({ ...pin, points: arc(JAKARTA, [pin.lon, pin.lat], 48) }));
      const regions = stops.map((_, region) => {
        const own = pins.filter((pin) => pin.region === region);
        if (own.length === 0) return OVERVIEW; // a country the map does not draw
        const lon = own.reduce((sum, pin) => sum + pin.lon, 0) / own.length;
        const lat = own.reduce((sum, pin) => sum + pin.lat, 0) / own.length;
        const spread = Math.max(...own.map((pin) => Math.hypot(pin.lon - lon, pin.lat - lat)));
        const zoom = Math.min(2.4, Math.max(1.4, 0.95 / Math.sin(((spread + 10) * Math.PI) / 180)));
        return { lon, lat: lat - 4, zoom, rise: 0.6 };
      });
      keys = steps.map((step): View => {
        if (!("region" in step)) return step.kind === "hero" ? HERO : OVERVIEW;
        const region = regions[step.region] ?? OVERVIEW;
        const pin = step.kind === "country" && pins.find((p) => p.code === step.code);
        // a country: close on it, a little low, so the cards above and below leave it in view
        return pin
          ? { lon: pin.lon, lat: pin.lat - 3, zoom: Math.min(2.8, region.zoom * 1.25), rise: 0.58 }
          : region;
      });
      if (!raf) draw(performance.now());
    }

    function progress(): number {
      const box = section?.getBoundingClientRect();
      if (!box) return 0;
      return Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - innerHeight)));
    }

    /** Hero text and region titles fade by scroll, one region at a time; country cards glide past. */
    function story(p: number, stop: number) {
      if (!section) return;
      const s = p * (keys.length - 1);
      const list = Math.min(1, Math.max(0, (s - 0.5) * 2));
      const vars = `${Math.max(0, 1 - s * 2).toFixed(3)} ${list.toFixed(3)}`;
      section.dataset["skip"] = stop >= skipFrom && stop < skipTo ? "in" : "out"; // the skip button slides in, then out
      const step = steps[stop];
      section.dataset["chapter"] =
        s < 0.5
          ? "hero"
          : step?.kind === "overview" || step?.kind === "orbit"
            ? "overview"
            : "route";
      if (vars !== lastVars) {
        const [hero = "1", list = "0"] = vars.split(" ");
        section.style.setProperty("--flight-hero", hero);
        section.style.setProperty("--flight-list", list);
        lastVars = vars;
      }
      // looked up each time: the language swap (Localized) can replace them after mount
      const region = step?.kind === "region" ? step.region : -1; // the title gives way to the country cards
      section.querySelectorAll(".home-flight__stop").forEach((li, i) => {
        li.classList.toggle("is-active", region === i);
      });
      section.querySelectorAll<HTMLElement>(".home-flight__cards").forEach((cards) => {
        const t = Math.max(-1.6, Math.min(1.6, s - Number(cards.dataset["step"])));
        const glide = t * (0.6 + 0.4 * Math.abs(t)); // slower while the cards are in the middle
        const value = glide.toFixed(4);
        if (cards.style.getPropertyValue("--card-t") === value) return;
        cards.style.setProperty("--card-t", value);
        cards.style.setProperty(
          "--card-o",
          Math.max(0, Math.min(1, (1 - Math.abs(t)) * 3)).toFixed(3),
        );
      });
    }

    function draw(now: number) {
      if (!ctx) return;
      const calm = calmNow();
      const moving = flight && !calm;
      const p = moving ? progress() : 1;
      // read before story() writes the styles: a layout read after a style write forces a layout mid-frame
      const el = ctx.canvas;
      const box = el.getBoundingClientRect();
      const tour = flight || calm ? "" : (pins[Math.floor(now / 5000) % pins.length]?.code ?? "");
      const chosen = picked ?? tour;
      if (!flight && chosen !== aim) {
        // a new country (or none): carry on from where a drag left the globe
        cam = { ...cam, lon: cam.lon + drag.lon, lat: cam.lat + drag.lat };
        drag.lon = 0;
        drag.lat = 0;
        aim = chosen;
      }
      if (!flight) {
        // the same close-up as Home's country step, or on a half globe the country 30° above the centre;
        // a little of the way each frame (at once with reduced motion)
        const pin = pins.find((p) => p.code === chosen);
        const goal = half
          ? pin
            ? { ...HALF, lon: pin.lon, lat: pin.lat - 30 }
            : HALF
          : (keys[steps.findIndex((s) => s.kind === "country" && s.code === chosen)] ?? OVERVIEW);
        const ease = calm ? 1 : 0.05;
        cam = {
          lon: cam.lon + (goal.lon - cam.lon) * ease,
          lat: cam.lat + (goal.lat - cam.lat) * ease,
          zoom: cam.zoom + (goal.zoom - cam.zoom) * ease,
          rise: cam.rise + (goal.rise - cam.rise) * ease,
        };
      }
      const { view: base, stop } = moving
        ? flightView(p, keys)
        : { view: flight ? OVERVIEW : cam, stop: keys.length - 1 };
      if (moving) story(p, stop);
      if (!drag.on && flight) {
        drag.lon *= 0.94; // let go: ease back to the story's camera (the sign-in globe stays where it is left)
        drag.lat *= 0.94;
      }
      const sway = calm ? 0 : Math.sin(now * 0.00011) * (stop === 0 ? 7 : 2);
      const view = {
        ...base,
        lon: base.lon + sway + drag.lon,
        // the sign-in half globe tilts further, so New Zealand can reach the top of it
        lat: Math.max(flight ? -60 : -80, Math.min(flight ? 60 : 80, base.lat + drag.lat)),
      };
      zoomNow = view.zoom;
      if (flight) satellite.view = view; // Home's sky turns with it
      // on a tall phone screen the globe may run past the sides, so it is not lost at the bottom
      const band = width * 2 * Math.min(gx, 1 - gx); // the widest strip centred on the globe
      const rest =
        view.zoom * 0.42 * Math.max(Math.min(band, height), 0.62 * Math.max(band, height));
      // the last scroll step: shrink and fly onto the galaxy's core, then fade into it
      const go = moving && satellite.on ? handoff(p * (keys.length - 1), keys.length - 1) : 0;
      const r = rest + (SMALL - rest) * go;
      const cx = width * gx + (satellite.x - box.left - width * gx) * go;
      const cy =
        height * (view.rise - lift) + (satellite.y - box.top - height * (view.rise - lift)) * go;
      const gone = Math.min(1, Math.max(0, (go - 0.8) / 0.2));
      const opacity = String(1 - gone);
      if (el.style.opacity !== opacity) el.style.opacity = opacity;
      satellite.handoff = go;
      const fade = 1 - go;
      const step = steps[stop];
      const focus = moving && step && "region" in step ? step.region : -1; // -1: everything lit
      const country = moving && step?.kind === "country" ? step.code : hovered || chosen;
      const lit = (lifted: { x: number; y: number; z: number }) =>
        lifted.z >= 0 || lifted.x * lifted.x + lifted.y * lifted.y > 1; // in front, or beside the limb

      ctx.clearRect(0, 0, width, height);
      sky?.draw(view, cx, cy, now, calm);
      // a soft rim around the black body: a wide faint halo under a tighter one, so it fades out gently
      for (const [reach, alpha] of [
        [4, 0.06],
        [2.5, 0.1],
      ] as const) {
        const glow = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * reach);
        glow.addColorStop(0, halo);
        glow.addColorStop(1, "transparent");
        ctx.globalAlpha = alpha;
        ctx.fillStyle = glow;
        ctx.fillRect(cx - r * reach, cy - r * reach, r * reach * 2, r * reach * 2);
      }
      ctx.globalAlpha = 1;
      const body = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, r); // lightly feathered edge
      body.addColorStop(0, black);
      body.addColorStop(1, "transparent");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      const size = Math.min(2, 0.8 * Math.sqrt(view.zoom)) * (r / rest);
      for (const [kind, color, floor, gain, scale] of [
        [3, rose, 0.05, 0.22, 0.7],
        [0, rose, 0.2, 0.55, 1],
        [1, white, 0.35, 0.65, 1],
        [2, gold, 0.55, 0.45, 1.2],
      ] as const) {
        ctx.fillStyle = color;
        const s = size * scale;
        for (const dot of dots) {
          if (dot.kind !== kind || (country && dot.code === country)) continue;
          const q = orthographic(dot.lon, dot.lat, view);
          if (q.z <= 0) continue;
          ctx.globalAlpha = floor + gain * q.z;
          ctx.fillRect(cx + q.x * r - s / 2, cy + q.y * r - s / 2, s, s);
        }
      }

      if (country) {
        // the highlighted country: its dots shine in the gold accent
        ctx.fillStyle = gold;
        const shine = calm ? 1 : 0.8 + 0.2 * Math.sin(now * 0.004);
        for (const dot of dots) {
          if (dot.code !== country) continue;
          const q = orthographic(dot.lon, dot.lat, view);
          if (q.z <= 0) continue;
          ctx.globalAlpha = Math.min(1, (0.6 + 0.4 * q.z) * shine);
          ctx.fillRect(
            cx + q.x * r - size * 0.75,
            cy + q.y * r - size * 0.75,
            size * 1.5,
            size * 1.5,
          );
        }
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = gold;
      arcs.forEach((flightArc, i) => {
        const on = focus === -1 || flightArc.region === focus;
        ctx.globalAlpha = (on ? 0.85 : 0.14) * fade;
        ctx.lineWidth = flightArc.code === country ? 2.4 : 1.2;
        ctx.beginPath();
        let open = false;
        const screen = flightArc.points.map((point) => {
          const q = orthographic(point.lon, point.lat, view, 1 + point.alt);
          return { x: cx + q.x * r, y: cy + q.y * r, shown: lit(q) };
        });
        for (const point of screen) {
          if (!point.shown) {
            open = false;
            continue;
          }
          if (open) ctx.lineTo(point.x, point.y);
          else ctx.moveTo(point.x, point.y);
          open = true;
        }
        ctx.stroke();
        if (!on || calm) return;
        const head = screen[Math.floor(((now * 0.00035 + i * 0.13) % 1) * (screen.length - 1))];
        if (head?.shown) stamp(head.x, head.y, 7, gold, 0.9 * fade);
      });

      ctx.lineWidth = 1.2;
      const home = { lon: JAKARTA[0], lat: JAKARTA[1], region: -1, code: "ID" };
      let label: { x: number; y: number } | undefined;
      spots = [];
      for (const [i, pin] of [home, ...pins].entries()) {
        const q = orthographic(pin.lon, pin.lat, view);
        if (q.z <= 0) continue;
        const x = cx + q.x * r;
        const y = cy + q.y * r;
        const on = focus === -1 || pin.region === -1 || pin.region === focus;
        const current = pin.code === country;
        if (pin.region !== -1) spots.push({ x, y, code: pin.code });
        if (current && !flight) label = { x, y };
        stamp(x, y, current ? 24 : on ? 12 : 6, gold, (on ? 0.6 : 0.25) * fade);
        ctx.globalAlpha = (on ? 1 : 0.5) * fade;
        ctx.fillStyle = pin.region === -1 ? gold : white;
        ctx.beginPath();
        ctx.arc(x, y, pin.region === -1 || current ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
        if (!on || calm) continue;
        const wave = (now * 0.0008 + i * 0.27) % 1;
        ctx.globalAlpha = (1 - wave) * 0.7 * fade;
        ctx.beginPath();
        ctx.arc(x, y, 3 + wave * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      if (label) {
        const name = PPI.find((c) => c.code === country)?.name ?? country;
        ctx.font = font;
        ctx.textAlign = "center";
        const half = ctx.measureText(name).width / 2 + 4; // kept inside the canvas near its edges
        ctx.globalAlpha = 1;
        ctx.fillStyle = white;
        ctx.shadowColor = black;
        ctx.shadowBlur = 6;
        ctx.fillText(name, Math.min(width - half, Math.max(half, label.x)), label.y - 18);
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    }

    function frame(now: number) {
      draw(now);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (!raf && visible && !calmNow()) raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(devicePixelRatio, 1.75);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const layout = getComputedStyle(canvas); // read again: a breakpoint may have changed them
      gx = Number(layout.getPropertyValue("--globe-x")) || 0.5;
      lift = Number(layout.getPropertyValue("--globe-lift")) || 0;
      half = layout.getPropertyValue("--globe-half").trim() === "1";
      const rest = half ? HALF : OVERVIEW;
      sky?.layout(rest, width * gx, height * (rest.rise - lift), width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!raf) draw(performance.now());
    }
    /** The nearest pin within 20 px of the pointer (pins sit close on a small globe), or "" over empty sea. */
    function near(e: PointerEvent) {
      let code = "";
      let best = 20;
      for (const spot of spots) {
        const d = Math.hypot(spot.x - e.offsetX, spot.y - e.offsetY);
        if (d < best) [code, best] = [spot.code, d];
      }
      return code;
    }
    function redraw() {
      if (!raf) draw(performance.now()); // reduced motion: no frame loop to show the change
    }
    function onDown(e: PointerEvent) {
      Object.assign(tap, { x: e.clientX, y: e.clientY });
      // Home scrolls by touch, so only the mouse turns it there; the sign-in globe turns by touch too
      if ((flight && e.pointerType !== "mouse") || still.matches) return;
      Object.assign(drag, { on: true, x: e.clientX, y: e.clientY });
      canvas?.setPointerCapture(e.pointerId);
    }
    function onMove(e: PointerEvent) {
      if (!drag.on) {
        const code = flight || e.pointerType !== "mouse" ? "" : near(e);
        if (code !== hovered) {
          hovered = code;
          redraw();
        }
        return;
      }
      drag.lon -= ((e.clientX - drag.x) * 0.25) / zoomNow;
      drag.lat += ((e.clientY - drag.y) * 0.25) / zoomNow;
      Object.assign(drag, { x: e.clientX, y: e.clientY });
    }
    function onUp(e: PointerEvent) {
      drag.on = false;
      // a click or tap, not a drag: fly to the pin under it, or out to the whole region on empty sea
      if (flight || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) return;
      picked = near(e);
      redraw();
    }
    function onLeave() {
      if (!hovered) return;
      hovered = "";
      redraw();
    }
    function onMotionChange() {
      if (flight) return; // the flight ignores the setting
      stop();
      if (still.matches) {
        section?.style.removeProperty("--flight-hero");
        section?.style.removeProperty("--flight-list");
        if (section) delete section.dataset["chapter"];
        section
          ?.querySelectorAll(".home-flight__stop")
          .forEach((li) => li.classList.remove("is-active"));
        section?.querySelectorAll<HTMLElement>(".home-flight__cards").forEach((cards) => {
          cards.style.removeProperty("--card-t");
          cards.style.removeProperty("--card-o");
        });
        lastVars = "";
        draw(performance.now());
      } else start();
    }

    const resizer = new ResizeObserver(resize);
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) start();
      else {
        stop();
        // scrolled past the story: the globe is the star's white dot now; above it: not yet
        const past = flight && section.getBoundingClientRect().top < 0;
        satellite.handoff = past ? 1 : 0;
      }
    });
    watcher.observe(canvas);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    still.addEventListener("change", onMotionChange);
    void load();
    start();
    return () => {
      stop();
      satellite.handoff = 0;
      satellite.view = null;
      canvas.style.removeProperty("opacity");
      resizer.disconnect();
      watcher.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      still.removeEventListener("change", onMotionChange);
    };
  }, [flight, codes]);

  return <canvas ref={ref} className="globe" aria-hidden="true" />;
}
