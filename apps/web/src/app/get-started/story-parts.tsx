"use client";

import { useId, type ReactNode } from "react";
import { Select } from "@website/ui";
import type { Dictionary } from "@/i18n/dictionaries";

export type Profile = Dictionary["profile"];

/** A round country flag from its two-letter code (public/flags, circle-flags, MIT: a font's flag emoji show as letters on Windows). */
export const Flag = (props: { code: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a small static SVG
  <img
    className="story-flag"
    src={`/flags/${props.code.toLowerCase()}.svg`}
    alt=""
    width={40}
    height={40}
    loading="lazy"
  />
);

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
