"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  angleOf,
  clockTime,
  gmtLabel,
  groupZones,
  indexAtAngle,
  type ZoneGroup,
} from "@/lib/zone-clock";
import zoneCountries from "@/lib/zone-countries.json";

const ZONES = Object.keys(zoneCountries);
const R = 112; // radius of the ring of stops

const place = (angle: number, radius: number) => ({
  x: 140 + radius * Math.sin((angle * Math.PI) / 180),
  y: 140 - radius * Math.cos((angle * Math.PI) / 180),
});

/** The wall clock of `zone`, ticking: no case and no ticks, just glowing hands. */
function Face(props: { zone: string; now: Date; glow: string; fade: string }) {
  const { h, m, s } = clockTime(props.zone, props.now);
  const hands: [number, number, string][] = [
    [(h % 12) * 30 + m / 2, 34, "story-hand--hour"],
    [m * 6 + s / 10, 50, "story-hand--minute"],
    [s * 6, 56, "story-hand--second"],
  ];
  return (
    // matrix = scale 1.3 around the centre (140): the labels stay out at radius 108
    <g transform="matrix(1.3 0 0 1.3 -42 -42)">
      <circle cx="140" cy="140" r="68" fill={`url(#${props.fade})`} />
      {hands.map(([angle, length, cls]) => (
        <line
          key={cls}
          x1="140"
          y1="140"
          x2={place(angle, length).x}
          y2={place(angle, length).y}
          className={`story-hand ${cls}`}
          filter={cls === "story-hand--second" ? `url(#${props.glow})` : undefined}
        />
      ))}
      <circle cx="140" cy="140" r="5" className="story-hand__ring" />
      <circle cx="140" cy="140" r="2.5" className="story-hand__pin" />
    </g>
  );
}

/** Spin the dial to a GMT offset; see who shares it and pick one of its zones. */
export function ZoneDial(props: {
  value: string;
  onChange: (zone: string) => void;
  labels: { dial: string; pick: string };
}) {
  const { value, onChange, labels } = props;
  const [now, setNow] = useState(() => new Date());
  const groups = useMemo<ZoneGroup[]>(() => groupZones(ZONES, new Date()), []);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const own = groups.findIndex((g) => g.zones.includes(value));
  const [index, setIndex] = useState(Math.max(own, 0));
  const [moved, setMoved] = useState(false); // the knob pulses until the first turn
  // The hand's angle never wraps, so it sweeps the short way past 12 o'clock.
  const [turn, setTurn] = useState(() => angleOf(Math.max(own, 0), groups.length));
  const group = groups[index];
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const choose = (next: number) => {
    const target = groups[next];
    if (!target || next === index) return;
    setIndex(next);
    setMoved(true);
    const to = angleOf(next, groups.length);
    setTurn((from) => to + 360 * Math.round((from - to) / 360));
    // keep the zone when it has the same offset, else the first zone of the new stop
    onChange(target.zones.includes(value) ? value : (target.zones[0] ?? value));
  };

  const spin = (event: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    choose(indexAtAngle((Math.atan2(dx, -dy) * 180) / Math.PI, groups.length));
  };

  const onKey = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    choose(Math.min(groups.length - 1, Math.max(0, index + step)));
  };

  if (!group) return null;
  const reach = R - 18;
  const zone = group.zones.includes(value) ? value : (group.zones[0] ?? value);

  return (
    <div className="story-zone">
      <svg
        ref={svg}
        className="story-dial"
        viewBox="0 0 280 280"
        role="slider"
        tabIndex={0}
        aria-label={labels.dial}
        aria-valuemin={0}
        aria-valuemax={groups.length - 1}
        aria-valuenow={index}
        aria-valuetext={gmtLabel(group.offset)}
        onKeyDown={onKey}
        onPointerDown={(event) => {
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          spin(event);
        }}
        onPointerMove={(event) => dragging.current && spin(event)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <defs>
          <radialGradient id={`${id}-air`}>
            <stop offset="0" style={{ stopColor: "var(--color-brand-400)", stopOpacity: 0.16 }} />
            <stop
              offset="0.55"
              style={{ stopColor: "var(--color-brand-600)", stopOpacity: 0.07 }}
            />
            <stop offset="1" style={{ stopColor: "var(--color-brand-600)", stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id={`${id}-face`}>
            <stop offset="0" style={{ stopColor: "var(--color-white)", stopOpacity: 0.1 }} />
            <stop offset="0.8" style={{ stopColor: "var(--color-white)", stopOpacity: 0.04 }} />
            <stop offset="1" style={{ stopColor: "var(--color-white)", stopOpacity: 0 }} />
          </radialGradient>
          <linearGradient
            id={`${id}-hand`}
            gradientUnits="userSpaceOnUse"
            x1="140"
            y1="140"
            x2="140"
            y2={140 - reach}
          >
            <stop offset="0" style={{ stopColor: "var(--color-brand-400)", stopOpacity: 0 }} />
            <stop offset="1" style={{ stopColor: "var(--color-brand-400)", stopOpacity: 0.95 }} />
          </linearGradient>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" result="soft" />
            <feMerge>
              <feMergeNode in="soft" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="140" cy="140" r="140" fill={`url(#${id}-air)`} />
        {groups.map((g, i) => {
          const a = angleOf(i, groups.length);
          const dot = place(a, R + 12);
          const text = place(a, R - 4);
          return (
            <g key={g.offset} data-on={i === index || undefined} className="story-stop">
              {i === index && (
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r="9"
                  className="story-stop__halo"
                  filter={`url(#${id}-glow)`}
                />
              )}
              <circle cx={dot.x} cy={dot.y} r={i === index ? 4.5 : 2.2} />
              {(i % 2 === 0 || i === index) && (
                <text x={text.x} y={text.y} textAnchor="middle" dominantBaseline="middle">
                  {g.offset === 0 ? "0" : (g.offset / 60).toFixed(g.offset % 60 ? 1 : 0)}
                </text>
              )}
            </g>
          );
        })}
        <g className="story-dial__arm" style={{ transform: `rotate(${turn}deg)` }}>
          <line
            x1="140"
            y1="140"
            x2="140"
            y2={140 - reach}
            className="story-dial__hand"
            stroke={`url(#${id}-hand)`}
          />
          {!moved && <circle cx="140" cy={140 - reach} r="7" className="story-dial__pulse" />}
          <circle cx="140" cy={140 - reach} r="7" className="story-dial__knob" />
        </g>
        <Face zone={zone} now={now} glow={`${id}-glow`} fade={`${id}-face`} />
      </svg>
      <div className="story-zone__info" aria-live="polite">
        <p className="story-zone__gmt" key={group.offset}>
          {gmtLabel(group.offset)}
        </p>
        <div className="story-chips" role="radiogroup" aria-label={labels.pick}>
          {group.zones.map((z) => (
            <button
              key={z}
              type="button"
              role="radio"
              aria-checked={z === zone}
              className="story-chip"
              onClick={() => onChange(z)}
            >
              {z.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
