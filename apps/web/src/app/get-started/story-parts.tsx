"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Select } from "@website/ui";
import type { Dictionary } from "@/i18n/dictionaries";

export type Profile = Dictionary["profile"];

/** A country flag from its two-letter code. */
export const flag = (code: string) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));

/** A "?" that explains the field in a small bubble on hover, focus or tap. */
export function Tip(props: { text: string }) {
  const id = useId();
  return (
    <span className="story-tip">
      <button type="button" className="story-tip__button" aria-describedby={id} aria-label="?">
        ?
      </button>
      <span id={id} role="tooltip" className="story-tip__bubble">
        {props.text}
      </span>
    </span>
  );
}

/** One question: label, tip, the control, and a check that pops when the answer is good. */
export function Ask(props: {
  id: string;
  label: string;
  tip: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <div className="story-ask" data-done={props.done || undefined}>
      <div className="story-ask__head">
        <label htmlFor={props.id}>{props.label}</label>
        <Tip text={props.tip} />
        <svg className="story-check" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="12" cy="12" r="11" />
          <path d="M7 12.5l3.2 3.2L17 9" />
        </svg>
      </div>
      {props.children}
    </div>
  );
}

const TICK = 34; // px per year on the ruler; keep in step with .story-ruler__tick in globals.css
const PAD = 8; // faded years drawn past each end of the range

/** One digit that rolls like an odometer: only the digit that changed moves. */
function Roll(props: { value: number; muted: boolean }) {
  return (
    <div className="story-roll" data-muted={props.muted || undefined} aria-hidden="true">
      {String(props.value)
        .split("")
        .map((digit, i) => (
          <span key={i} className="story-roll__digit">
            <span style={{ transform: `translateY(${-Number(digit)}em)` }}>
              {Array.from({ length: 10 }, (_, n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        ))}
    </div>
  );
}

/**
 * A year on a draggable ruler: drag anywhere, flick to glide; it always settles on a whole year.
 * Tapping takes the year under the needle. The year stays empty (muted) until the first move or tap.
 */
export function YearDial(props: {
  label: string;
  value: string;
  min: number;
  max: number;
  anchor: number;
  onChange: (value: string) => void;
}) {
  const { min, max } = props;
  const start = props.value ? Number(props.value) : props.anchor;
  const pos = useRef(start);
  const shown = useRef(start);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const wheelEnd = useRef(0);
  const drag = useRef<{ x: number; from: number; t: number; v: number; moved: boolean } | null>(
    null,
  );
  const [year, setYear] = useState(start);
  const clamp = (p: number) => Math.min(max, Math.max(min, p));
  const move = (p: number) => {
    pos.current = p;
    if (track.current)
      track.current.style.transform = `translateX(${-(p - (min - PAD) + 0.5) * TICK}px)`;
    const y = Math.round(p);
    if (y !== shown.current) {
      shown.current = y;
      setYear(y);
      navigator.vibrate?.(4);
    }
  };
  const settle = () => {
    const from = pos.current;
    const to = Math.round(from);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 180);
      move(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) frame.current = requestAnimationFrame(step);
      else props.onChange(String(to));
    };
    frame.current = requestAnimationFrame(step);
  };
  const glide = (speed: number) => {
    let v = speed; // years per ms
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      v *= 0.995 ** dt;
      const next = clamp(pos.current + v * dt);
      if (next === min || next === max) v = 0;
      move(next);
      if (Math.abs(v) > 0.0015) frame.current = requestAnimationFrame(step);
      else settle();
    };
    frame.current = requestAnimationFrame(step);
  };
  const sync = useEffectEvent((to: number) => move(to));
  useEffect(() => {
    if (props.value && Number(props.value) !== shown.current) sync(Number(props.value));
  }, [props.value]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(wheelEnd.current);
    },
    [],
  );
  // The mouse wheel turns the dial one year per notch. React's wheel handler is passive, so this
  // one is native; at either end the wheel is left to scroll the page.
  const onWheel = useEffectEvent((e: WheelEvent) => {
    const next = clamp(pos.current + (e.deltaY || e.deltaX) / 100);
    if (next === pos.current) return;
    e.preventDefault();
    cancelAnimationFrame(frame.current);
    clearTimeout(wheelEnd.current);
    move(next);
    wheelEnd.current = window.setTimeout(settle, 120);
  });
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const handler = (e: WheelEvent) => onWheel(e);
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const to =
      e.key === "Home"
        ? min
        : e.key === "End"
          ? max
          : step
            ? clamp(Math.round(pos.current) + step)
            : null;
    if (to === null) return;
    e.preventDefault();
    cancelAnimationFrame(frame.current);
    move(to);
    props.onChange(String(to));
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = clamp(d.from - (e.clientX - d.x) / TICK);
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = 0.8 * ((p - pos.current) / dt) + 0.2 * d.v;
    d.t = e.timeStamp;
    if (Math.abs(e.clientX - d.x) > 3) d.moved = true;
    move(p);
  };

  return (
    <div
      ref={root}
      className="story-yeardial"
      role="slider"
      tabIndex={0}
      aria-label={props.label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={year}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        cancelAnimationFrame(frame.current);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, from: pos.current, t: e.timeStamp, v: 0, moved: false };
      }}
      onPointerMove={onMove}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.moved) glide(d.v);
        else settle();
      }}
      onPointerCancel={() => {
        if (!drag.current) return;
        drag.current = null;
        settle();
      }}
    >
      <Roll value={year} muted={!props.value} />
      <div className="story-ruler" aria-hidden="true">
        <div
          ref={track}
          className="story-ruler__track"
          style={{ transform: `translateX(${-(start - (min - PAD) + 0.5) * TICK}px)` }}
        >
          {Array.from({ length: max - min + 1 + 2 * PAD }, (_, i) => {
            const y = min - PAD + i;
            const major = y % 5 === 0;
            return (
              <span
                key={y}
                className="story-ruler__tick"
                data-major={major || undefined}
                data-out={y < min || y > max || undefined}
              >
                {major ? y : ""}
              </span>
            );
          })}
        </div>
        <span className="story-ruler__needle" />
      </div>
    </div>
  );
}

/** A dropdown of `[value, label]` pairs. */
export function Pick(props: {
  id: string;
  t: Profile;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t } = props;
  return (
    <Select
      id={props.id}
      className="ui-input"
      searchLabel={t.search}
      emptyLabel={t.noMatches}
      value={props.value}
      disabled={props.disabled}
      onChange={(e) => props.onChange(e.target.value)}
    >
      <option value="">{t.choose}</option>
      {props.options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </Select>
  );
}

/** A province or city list; typed by hand when the country has none for it. */
export function Place(props: {
  id: string;
  t: Profile;
  value: string;
  list: string[] | null;
  onChange: (value: string) => void;
}) {
  if (props.list !== null && props.list.length === 0)
    return (
      <input
        id={props.id}
        className="ui-input"
        value={props.value}
        autoComplete="off"
        onChange={(e) => props.onChange(e.target.value)}
      />
    );
  return (
    <Pick
      id={props.id}
      t={props.t}
      value={props.value}
      options={(props.list ?? []).map((name) => [name, name] as const)}
      onChange={props.onChange}
      disabled={props.list === null}
    />
  );
}

/** Big picture cards to pick one answer from a few (gender, level, relationship). */
export function Cards(props: {
  label: string;
  value: string;
  options: readonly (readonly [value: string, text: string, glyph: ReactNode])[];
  onChange: (value: string) => void;
  small?: boolean;
  /** Tall cards with a big symbol (gender). */
  art?: boolean;
  /** Many options (countries): as many columns as fit. */
  grid?: boolean;
  /** Plain text pills with no symbol (degree). */
  chips?: boolean;
}) {
  return (
    <div
      className="story-cards"
      role="radiogroup"
      aria-label={props.label}
      data-small={props.small || undefined}
      data-grid={props.grid || undefined}
      data-art={props.art || undefined}
      data-chips={props.chips || undefined}
    >
      {props.options.map(([value, text, glyph]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={props.value === value}
          className="story-card"
          onClick={() => props.onChange(value)}
        >
          {glyph && (
            <span className="story-card__glyph" aria-hidden="true">
              {glyph}
            </span>
          )}
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

const ROW = 40; // px; keep in step with .story-wheel__col in globals.css

/** One wheel: native scroll-snap, the centred row is the answer. Tap a row or use the arrow keys to move. */
function Wheel(props: {
  label: string;
  items: readonly string[];
  index: number;
  set: boolean;
  onIndex: (index: number) => void;
}) {
  const uid = useId();
  const col = useRef<HTMLDivElement>(null);
  const reported = useRef(props.index);
  const last = props.items.length - 1;
  useEffect(() => {
    // A scroll the user made already sits in place; only move for changes that came from elsewhere.
    if (reported.current !== props.index) {
      reported.current = props.index;
      col.current?.scrollTo({ top: props.index * ROW });
    } else if (col.current && col.current.scrollTop === 0 && props.index > 0) {
      col.current.scrollTop = props.index * ROW;
    }
  }, [props.index]);
  const go = (i: number) =>
    col.current?.scrollTo({ top: Math.min(last, Math.max(0, i)) * ROW, behavior: "smooth" });
  return (
    <div
      ref={col}
      className="story-wheel__col"
      role="listbox"
      tabIndex={0}
      aria-label={props.label}
      aria-activedescendant={`${uid}-${props.index}`}
      onScroll={(e) => {
        const i = Math.min(last, Math.round(e.currentTarget.scrollTop / ROW));
        if (i !== reported.current) {
          reported.current = i;
          props.onIndex(i);
        }
      }}
      onKeyDown={(e) => {
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (step) {
          e.preventDefault();
          go(props.index + step);
        }
      }}
    >
      {props.items.map((text, i) => (
        <div
          key={text}
          id={`${uid}-${i}`}
          role="option"
          aria-selected={props.set && i === props.index}
          data-on={(props.set && i === props.index) || undefined}
          onClick={() => go(i)}
        >
          {text}
        </div>
      ))}
    </div>
  );
}

/** Date of birth as three wheels (year, month, day) that write "YYYY-MM-DD". Empty until the first move. */
export function DobWheel(props: {
  label: string;
  names: { year: string; month: string; day: string };
  months: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const now = new Date().getFullYear();
  const years = Array.from({ length: 86 }, (_, i) => now - 15 - i); // age 15–100, as the profile rules
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(props.value);
  const [y, mo, d] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [now - 25, 1, 1];
  const days = new Date(y, mo, 0).getDate();
  const commit = (year: number, month: number, day: number) => {
    const clamped = Math.min(day, new Date(year, month, 0).getDate());
    props.onChange(`${year}-${String(month).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`);
  };
  return (
    <div className="story-wheel" role="group" aria-label={props.label}>
      <Wheel
        label={props.names.day}
        items={Array.from({ length: days }, (_, i) => String(i + 1))}
        index={Math.min(d, days) - 1}
        set={!!m}
        onIndex={(i) => commit(y, mo, i + 1)}
      />
      <Wheel
        label={props.names.month}
        items={props.months}
        index={mo - 1}
        set={!!m}
        onIndex={(i) => commit(y, i + 1, d)}
      />
      <Wheel
        label={props.names.year}
        items={years.map(String)}
        index={Math.max(0, years.indexOf(y))}
        set={!!m}
        onIndex={(i) => commit(years[i] ?? y, mo, d)}
      />
    </div>
  );
}
