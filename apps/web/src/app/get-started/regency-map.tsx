"use client";

import { useEffect, useMemo, useState } from "react";
import { fitView, useMapView, type MapFrame, type MapView } from "@website/ui";
import { ISLANDS, islandOf, type Island } from "@/lib/indonesia-islands";

type Box = [number, number, number, number];
type Outlines = { provinces: Record<string, string>; islands: Record<string, string> };
type Data = {
  provinces: Record<string, { box: Box; items: [string, string][] }>;
  outlines: Outlines;
};

const RATIO = 1.7; // width / height of the map frame
let loading: Promise<Data> | null = null;
/**
 * The boundaries are 280 KB (the outlines 70 KB): fetched on first use, then kept. The outlines are the light
 * versions drawn until a province is chosen: one line
 * around each island, and around each province of the chosen island.
 */
const load = () =>
  (loading ??= Promise.all([
    import("@/lib/indonesia-regencies.json"),
    import("@/lib/indonesia-outlines.json"),
  ]).then(
    ([regencies, outlines]) =>
      ({ ...(regencies.default as object), outlines: outlines.default }) as unknown as Data,
  ));

/** The middle of the biggest ring of an outline path: a point on the land, where the name goes. */
function centreOf(d: string): [number, number] | null {
  let best: { area: number; at: [number, number] } | null = null;
  for (const ring of d.split("z")) {
    const n = ring.match(/-?\d+/g)?.map(Number) ?? []; // "Mx yldx dy...": a start, then steps
    if (n.length < 6) continue;
    let [x = 0, y = 0] = n;
    const pts = [[x, y]];
    for (let i = 2; i + 1 < n.length; i += 2) pts.push([(x += n[i] ?? 0), (y += n[i + 1] ?? 0)]);
    let [area, cx, cy] = [0, 0, 0];
    pts.forEach(([x1 = 0, y1 = 0], i) => {
      const [x2 = 0, y2 = 0] = pts[(i + 1) % pts.length] ?? [];
      const cross = x1 * y2 - x2 * y1;
      area += cross;
      cx += (x1 + x2) * cross;
      cy += (y1 + y2) * cross;
    });
    if (area !== 0 && (!best || Math.abs(area) > best.area))
      best = { area: Math.abs(area), at: [cx / (3 * area), cy / (3 * area)] };
  }
  return best?.at ?? null;
}

const merge = (boxes: Box[]): Box | null =>
  boxes.length === 0
    ? null
    : [
        Math.min(...boxes.map((b) => b[0])),
        Math.min(...boxes.map((b) => b[1])),
        Math.max(...boxes.map((b) => b[2])),
        Math.max(...boxes.map((b) => b[3])),
      ];

function build(data: Data) {
  const entries = Object.entries(data.provinces);
  const groups = ISLANDS.map((k) => [k, entries.filter(([name]) => islandOf(name) === k)] as const)
    .filter(([, list]) => list.length > 0)
    .map(([k, list]) => ({
      island: k,
      list,
      box: merge(list.map(([, p]) => p.box)) as Box,
      outline: data.outlines.islands[k] ?? "",
    }))
    .map((g) => ({
      ...g,
      name: centreOf(g.outline) ?? [(g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2],
    }));
  const world = merge(groups.map((g) => g.box));
  if (!world) return null;
  const spanX = (world[2] - world[0]) * 1.06;
  const spanY = (world[3] - world[1]) * 1.06;
  const w = Math.max(spanX, spanY * RATIO);
  const focus: MapView = {
    x: (world[0] + world[2]) / 2 - w / 2,
    y: (world[1] + world[3]) / 2 - w / RATIO / 2,
    w,
    h: w / RATIO,
  };
  // The centre may wander over the country; zoom reaches a single city.
  const bounds = { x: world[0], y: world[1], w: world[2] - world[0], h: world[3] - world[1] };
  const frame: MapFrame = { focus, bounds, maxZoom: 150 };
  return { groups, frame };
}
type Geo = NonNullable<ReturnType<typeof build>>;

/** Where the camera rests for the current choice: the province, else the island, else the country. */
function focusOf(geo: Geo, data: Data, island: Island | "", province: string): MapView {
  const box = data.provinces[province]?.box ?? geo.groups.find((g) => g.island === island)?.box;
  return box
    ? fitView(
        { x: box[0], y: box[1], width: box[2] - box[0], height: box[3] - box[1] },
        geo.frame,
        0.85,
      )
    : geo.frame.focus;
}

type Props = {
  island: Island | "";
  province: string;
  regency: string;
  labels: {
    map: string;
    hintIsland: string;
    hintProvince: string;
    hint: string;
    loading: string;
    whole: string;
    all: string;
    zoomIn: string;
    zoomOut: string;
    reset: string;
  };
  islandNames: Record<Island, string>;
  onIsland: (island: Island | "") => void;
  onProvince: (province: string) => void;
  onRegency: (province: string, regency: string) => void;
};

/**
 * One map for the whole Home answer, in the look of the country map: all of Indonesia with real
 * boundaries. Drag and zoom freely; every choice (island, province, regency or city) glides the
 * camera to it.
 */
export function RegencyMap(props: Props) {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    void load().then(setData);
  }, []);
  const geo = useMemo(() => (data ? build(data) : null), [data]);
  if (!data) return <p className="story-map__hint">{props.labels.loading}</p>;
  if (!geo) return null; // no boundaries at all: the dropdowns still work
  return <Surface {...props} data={data} geo={geo} />;
}

function Surface(props: Props & { data: Data; geo: Geo }) {
  const { data, geo, island, province, regency, labels } = props;
  const { view, svgRef, glideTo, zoomCentre, dragged, dragProps } = useMapView(
    geo.frame,
    focusOf(geo, data, island, province),
  );
  const [hover, setHover] = useState<{ island: Island; item: string; province: string } | null>(
    null,
  );

  // Dropdowns, taps and the back link all change island/province: the camera follows.
  useEffect(() => {
    const id = requestAnimationFrame(() => glideTo(focusOf(geo, data, island, province)));
    return () => cancelAnimationFrame(id);
  }, [geo, data, island, province, glideTo]);

  const level = province ? 2 : island ? 1 : 0;
  const caption = hover
    ? !hover.province
      ? props.islandNames[hover.island]
      : hover.item
        ? `${hover.item} · ${hover.province}`
        : hover.province
    : regency
      ? `${regency} · ${province}`
      : [labels.hintIsland, labels.hintProvince, labels.hint][level];

  return (
    <div className="story-regions">
      <div className="ui-map">
        <svg
          ref={svgRef}
          className="ui-map__svg"
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          style={{ aspectRatio: RATIO }}
          data-level={level}
          role="group"
          aria-label={labels.map}
          onPointerLeave={() => setHover(null)}
          {...dragProps}
        >
          {geo.groups.map(({ island: k, list, outline }) =>
            island === k ? (
              <g key={k}>
                {list.map(([name, { items }]) => (
                  <g
                    key={name}
                    className="story-province"
                    data-focus={name === province || undefined}
                    data-dim={(province && name !== province) || undefined}
                  >
                    {name === province ? (
                      // the chosen city is drawn last so its border is not hidden by its neighbours
                      [...items]
                        .sort((a, b) => +(a[0] === regency) - +(b[0] === regency))
                        .map(([item, d]) => (
                          <path
                            key={item}
                            d={d}
                            fillRule="evenodd"
                            className="ui-map__country"
                            data-on={item === regency || undefined}
                            data-hover={
                              (hover?.province === name && hover.item === item) || undefined
                            }
                            onPointerEnter={() => setHover({ island: k, item, province: name })}
                            onClick={() => !dragged() && props.onRegency(name, item)}
                          />
                        ))
                    ) : (
                      // the light version: one line around the province
                      <path
                        d={data.outlines.provinces[name] ?? ""}
                        className="ui-map__country"
                        data-hover={(hover?.province === name && !hover.item) || undefined}
                        onPointerEnter={() => setHover({ island: k, item: "", province: name })}
                        onClick={() => !dragged() && props.onProvince(name)}
                      />
                    )}
                  </g>
                ))}
              </g>
            ) : (
              // the lightest version: one line around the island
              <g key={k} className="story-province" data-dim={island ? true : undefined}>
                <path
                  d={outline}
                  className="ui-map__country"
                  data-hover={(level === 0 && hover?.island === k) || undefined}
                  onPointerEnter={() => setHover({ island: k, item: "", province: "" })}
                  onClick={() => !dragged() && props.onIsland(k)}
                />
              </g>
            ),
          )}
          {geo.groups.map(({ island: k, name }) => (
            <text
              key={k}
              className="story-isle__name"
              x={name[0]}
              y={name[1]}
              fontSize={150}
              textAnchor="middle"
              dominantBaseline="central"
              data-hidden={view.w < geo.frame.focus.w * 0.7 || undefined}
            >
              {props.islandNames[k]}
            </text>
          ))}
        </svg>
        <div className="ui-map__controls">
          <button
            type="button"
            className="ui-map__control"
            aria-label={labels.zoomIn}
            onClick={() => zoomCentre(1.5)}
          >
            +
          </button>
          <button
            type="button"
            className="ui-map__control"
            aria-label={labels.zoomOut}
            onClick={() => zoomCentre(1 / 1.5)}
          >
            −
          </button>
          <button
            type="button"
            className="ui-map__control"
            aria-label={labels.reset}
            onClick={() => glideTo(geo.frame.focus)}
          >
            ⟲
          </button>
        </div>
      </div>
      <p className="story-map__hint" role="status">
        {caption}
      </p>
      {level > 0 && (
        <button
          type="button"
          className="story-regions__back"
          aria-label={province ? labels.whole : labels.all}
          title={province ? labels.whole : labels.all}
          onClick={() => (province ? props.onProvince("") : props.onIsland(""))}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
