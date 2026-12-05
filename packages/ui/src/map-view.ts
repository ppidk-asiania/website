import { COUNTRIES, MAP_BOUNDS, MAP_FOCUS } from "./map-countries";

export interface MapView {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Where a map starts (`focus`), how far its centre may wander (`bounds`) and how far it zooms. */
export interface MapFrame {
  readonly focus: MapView;
  readonly bounds: MapView;
  readonly maxZoom: number;
}

export const COUNTRY_FRAME: MapFrame = { focus: MAP_FOCUS, bounds: MAP_BOUNDS, maxZoom: 8 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function keepOverMap(view: MapView, { bounds }: MapFrame): MapView {
  const cx = clamp(view.x + view.w / 2, bounds.x, bounds.x + bounds.w);
  const cy = clamp(view.y + view.h / 2, bounds.y, bounds.y + bounds.h);
  return { ...view, x: cx - view.w / 2, y: cy - view.h / 2 };
}

export function zoomView(
  view: MapView,
  factor: number,
  px: number,
  py: number,
  frame: MapFrame = COUNTRY_FRAME,
): MapView {
  const { focus } = frame;
  const w = clamp(view.w / factor, Math.min(focus.w / frame.maxZoom, view.w), focus.w);
  const scale = w / view.w;
  return keepOverMap(
    {
      x: px - (px - view.x) * scale,
      y: py - (py - view.y) * scale,
      w,
      h: (w * focus.h) / focus.w,
    },
    frame,
  );
}

export function panView(
  view: MapView,
  dx: number,
  dy: number,
  frame: MapFrame = COUNTRY_FRAME,
): MapView {
  return keepOverMap({ ...view, x: view.x + dx, y: view.y + dy }, frame);
}

/** The view in which `box` fills `share` of the map (50% by default). */
export function fitView(
  box: { x: number; y: number; width: number; height: number },
  frame: MapFrame = COUNTRY_FRAME,
  share = 0.5,
): MapView {
  const { focus } = frame;
  const fill = Math.max(box.width, (box.height * focus.w) / focus.h) / share;
  const w = Math.min(fill, focus.w);
  const h = (w * focus.h) / focus.w;
  return keepOverMap(
    { x: box.x + box.width / 2 - w / 2, y: box.y + box.height / 2 - h / 2, w, h },
    frame,
  );
}

export function countryBox(
  code: string,
): { x: number; y: number; width: number; height: number } | null {
  const d = COUNTRIES.find((c) => c.code === code)?.d;
  if (!d) return null;
  const points = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [
    Number(x),
    Number(y),
  ]);
  const xs = points.map(([x]) => x as number);
  const ys = points.map(([, y]) => y as number);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export function approachView(view: MapView, target: MapView, share: number): MapView {
  const mix = (a: number, b: number) => a + (b - a) * share;
  return {
    x: mix(view.x, target.x),
    y: mix(view.y, target.y),
    w: mix(view.w, target.w),
    h: mix(view.h, target.h),
  };
}
