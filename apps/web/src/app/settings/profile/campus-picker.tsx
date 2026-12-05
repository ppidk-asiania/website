"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useDropdown } from "@website/ui";
import { SiteDialog } from "@/components/site-dialog";
import { FieldIcon } from "@/components/site-field-icon";
import type { Dictionary } from "@/i18n/dictionaries";
import type { UniversityChoice } from "@/server/universities";
import { campusChoicesAction, proposeCampusAction } from "./actions";

type Text = Dictionary["profile"];

/** The dropdown's only item while the typed search finds no campus. */
const MISSING = "missing";

export function CampusPicker(props: {
  t: Text;
  countryCode: string;
  value: { id: string | null; name: string };
  onChange: (value: { id: string | null; name: string }) => void;
  error: string | undefined;
  /** Off before sign-in (Get Started): only a member can propose a campus. */
  canPropose?: boolean;
}) {
  const { t, countryCode } = props;
  const [choices, setChoices] = useState<UniversityChoice[]>([]);
  const [proposing, setProposing] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { trigger, box, open, position, show, hide } = useDropdown<HTMLInputElement>();
  const listId = useId();
  const [active, setActive] = useState(0);

  useEffect(() => {
    let current = true;
    void campusChoicesAction(countryCode).then((list) => {
      if (current) setChoices(list);
    });
    return () => {
      current = false;
    };
  }, [countryCode]);

  const query = props.value.name.trim().toLowerCase();
  const matches = choices
    .filter(
      (c) =>
        query === "" ||
        c.name.toLowerCase().includes(query) ||
        c.aliases.some((a) => a.toLowerCase().includes(query)),
    )
    .slice(0, 50);

  const items =
    matches.length > 0
      ? matches.map((c) => ({
          id: c.id,
          label: c.pending ? `${c.name} (${t.universityPending})` : c.name,
        }))
      : props.canPropose === false
        ? []
        : [{ id: MISSING, label: t.universityMissing }];
  const activeId = open && items[active] ? `${listId}-${active}` : undefined;

  const choose = (id: string) => {
    hide();
    if (id === MISSING) {
      setName(props.value.name);
      setCity("");
      setMessage(null);
      setProposing(true);
      return;
    }
    const choice = matches.find((c) => c.id === id);
    if (choice) props.onChange({ id: choice.id, name: choice.name });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else
        setActive((i) =>
          Math.min(Math.max(i + (event.key === "ArrowDown" ? 1 : -1), 0), items.length - 1),
        );
    } else if (event.key === "Enter" && open && items[active]) {
      event.preventDefault();
      choose(items[active].id);
    } else if (event.key === "Escape" || event.key === "Tab") {
      hide();
    }
  };

  const propose = async () => {
    setBusy(true);
    const result = await proposeCampusAction({ name, countryCode, city });
    setBusy(false);
    if (result.ok) {
      setChoices((list) => [
        ...list,
        { id: result.id, name: result.name, aliases: [], pending: true },
      ]);
      props.onChange({ id: result.id, name: result.name });
      setProposing(false);
      setMessage(t.universityProposed);
      return;
    }
    setMessage(result.error === "duplicate" ? result.message : t.invalid);
  };

  return (
    <div className="site-profile-row">
      <label htmlFor="profile-university">{t.university}</label>
      <div className="site-profile-stack">
        <div className="ui-combo" ref={box}>
          <input
            id="profile-university"
            ref={trigger}
            className="ui-input"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            autoComplete="off"
            value={props.value.name}
            required
            onFocus={() => countryCode && show()}
            onClick={() => countryCode && show()}
            onKeyDown={onKeyDown}
            onChange={(e) => {
              props.onChange({ id: null, name: e.target.value });
              setActive(0);
              if (countryCode) show();
            }}
          />
          {open && countryCode && items.length > 0 && (
            <div className="ui-combo__panel" style={position}>
              <ul id={listId} role="listbox" className="ui-combo__list" aria-label={t.university}>
                {items.map((item, i) => (
                  <li
                    key={item.id}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={item.id === props.value.id}
                    className={[
                      "ui-combo__option",
                      i === active ? "ui-combo__option--active" : "",
                      item.id === props.value.id ? "ui-combo__option--selected" : "",
                      item.id === MISSING ? "site-profile-add" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(item.id)}
                  >
                    {item.id === MISSING && (
                      <FieldIcon name="plus" className="site-settings-icon" />
                    )}
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {(props.error ?? (!proposing && message)) && (
          <p role="status" className="ui-message" data-tone={props.error ? "error" : "info"}>
            {props.error ?? message}
          </p>
        )}
      </div>
      {proposing && (
        <SiteDialog
          title={t.universityMissing}
          intro={t.universityProposeIntro}
          onClose={() => setProposing(false)}
        >
          {/* no <form>: this sits inside the profile form, and Enter must not save the profile */}
          <div
            className="site-settings-dialog__form"
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (!busy && name.trim().length >= 3) void propose();
            }}
          >
            <label className="ui-field site-settings-dialog__field">
              <span className="site-settings-label">{t.university}</span>
              <input
                className="ui-input"
                value={name}
                autoFocus
                maxLength={200}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="ui-field site-settings-dialog__field">
              <span className="site-settings-label">{t.universityCity}</span>
              <input
                className="ui-input"
                value={city}
                maxLength={100}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            {message && (
              <p role="alert" className="ui-message">
                {message}
              </p>
            )}
            <div className="site-settings-dialog__actions">
              <button
                type="button"
                className="site-settings-button"
                onClick={() => setProposing(false)}
              >
                <FieldIcon name="back" className="site-settings-icon" />
                {t.universityBack}
              </button>
              <button
                type="button"
                className="site-settings-button"
                disabled={busy || name.trim().length < 3}
                onClick={() => void propose()}
              >
                {t.universityPropose}
              </button>
            </div>
          </div>
        </SiteDialog>
      )}
    </div>
  );
}
