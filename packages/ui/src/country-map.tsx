"use client";

import { useImperativeHandle, useState, type Ref } from "react";
import { COUNTRIES, MAP_FOCUS } from "./map-countries";
import { COUNTRY_FRAME, countryBox, fitView, type MapView } from "./map-view";
import { useMapView } from "./use-map-view";

export interface CountryMapHandle {
  /** Zoom so the country fills 50% of the map. */
  fitTo(code: string): void;
}

const area = (code: string) => {
  const box = countryBox(code);
  return box ? box.width * box.height : 0;
};
// Small countries last, so their padded hit area wins over a big neighbour's at sea.
const HIT_ORDER = [...COUNTRIES].sort((a, b) => area(b.code) - area(a.code));

const codeAt = (target: EventTarget) =>
  (target as Element).closest("[data-code]")?.getAttribute("data-code") ?? null;

const fitted = (code: string | null | undefined): MapView | null => {
  const box = code ? countryBox(code) : null;
  return box && fitView(box);
};

/** Draggable, zoomable map of the Asia–Oceania countries; a click chooses a country. */
export function CountryMap(props: {
  ref?: Ref<CountryMapHandle>;
  locale: string;
  labels: { map: string; zoomIn: string; zoomOut: string; reset: string };
  marked: readonly string[];
  selected: string | null;
  focus?: string | null;
  onSelect: (code: string) => void;
}) {
  const { view, svgRef, glideTo, zoomCentre, dragged, dragProps } = useMapView(
    COUNTRY_FRAME,
    fitted(props.focus) ?? MAP_FOCUS,
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const names = new Intl.DisplayNames([props.locale], { type: "region", fallback: "code" });

  useImperativeHandle(props.ref, () => ({
    fitTo: (code) => {
      const target = fitted(code);
      if (target) glideTo(target);
    },
  }));

  const choose = (target: EventTarget) => {
    const code = codeAt(target);
    if (code) props.onSelect(code);
  };
  const outlined = COUNTRIES.find((c) => c.code === hovered);

  return (
    <div className="ui-map">
      <svg
        ref={svgRef}
        className="ui-map__svg"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        role="group"
        aria-label={props.labels.map}
        onPointerOver={(e) => setHovered(codeAt(e.target))}
        onPointerLeave={() => setHovered(null)}
        {...dragProps}
        onClick={(e) => {
          if (!dragged()) choose(e.target);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          choose(e.target);
        }}
      >
        <g aria-hidden="true">
          {HIT_ORDER.map((country) => (
            <path
              key={country.code}
              d={country.d}
              data-code={country.code}
              className="ui-map__hit"
            />
          ))}
        </g>
        {COUNTRIES.map((country) => (
          <path
            key={country.code}
            d={country.d}
            data-code={country.code}
            className={`ui-map__country${props.marked.includes(country.code) ? " ui-map__country--marked" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={names.of(country.code)}
            // Node and the browser ship different CLDR data, so a few names differ (e.g. "SAR" vs "DAK").
            suppressHydrationWarning
            aria-pressed={props.selected === country.code}
            data-hover={hovered === country.code || undefined}
          />
        ))}
        {outlined && <path d={outlined.d} className="ui-map__outline" aria-hidden="true" />}
      </svg>
      <div className="ui-map__controls">
        <button
          type="button"
          className="ui-map__control"
          aria-label={props.labels.zoomIn}
          onClick={() => zoomCentre(1.5)}
        >
          +
        </button>
        <button
          type="button"
          className="ui-map__control"
          aria-label={props.labels.zoomOut}
          onClick={() => zoomCentre(1 / 1.5)}
        >
          −
        </button>
        <button
          type="button"
          className="ui-map__control"
          aria-label={props.labels.reset}
          onClick={() => glideTo(MAP_FOCUS)}
        >
          ⟲
        </button>
      </div>
    </div>
  );
}
