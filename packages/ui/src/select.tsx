"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { filterOptions, needsSearch, optionsFrom } from "./select-model";

export function useDropdown<T extends HTMLElement>() {
  const trigger = useRef<T>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});

  const place = () => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    const above = below < 280 && rect.top > below;
    const pageWidth = document.documentElement.getBoundingClientRect().width;
    setPosition({
      ...(rect.left > pageWidth / 2 ? { right: pageWidth - rect.right } : { left: rect.left }),
      width: rect.width,
      ...(above ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  };

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  return {
    trigger,
    box,
    open,
    position,
    show: () => {
      place();
      setOpen(true);
    },
    hide: () => setOpen(false),
  };
}

export function Select({
  id,
  className,
  disabled,
  prefix,
  searchLabel = "Search…",
  emptyLabel = "No matches",
  "aria-label": ariaLabel,
  ...rest
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "prefix"> & {
  prefix?: ReactNode;
  /** The search box's placeholder and name (the app translates it). */
  searchLabel?: string;
  /** Shown when the search matches nothing. */
  emptyLabel?: string;
}) {
  const options = optionsFrom(rest.children);
  const native = useRef<HTMLSelectElement>(null);
  const { trigger, box, open, position, show: showPanel, hide } = useDropdown<HTMLButtonElement>();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState(String(rest.defaultValue ?? options[0]?.value ?? ""));
  const current = rest.value === undefined ? picked : String(rest.value);
  const searchable = needsSearch(options);
  const shown = filterOptions(options, query);
  const activeId = open && shown[active] ? `${listId}-${active}` : undefined;

  const show = () => {
    setQuery("");
    setActive(
      Math.max(
        options.findIndex((o) => o.value === current),
        0,
      ),
    );
    showPanel();
  };

  const choose = (value: string) => {
    const select = native.current;
    hide();
    trigger.current?.focus();
    if (!select || select.value === value) return;
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    setPicked(value);
  };

  const onOpenKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + step, 0), shown.length - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = shown[active];
      if (option && !option.disabled) choose(option.value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      hide();
      trigger.current?.focus();
    } else if (event.key === "Tab") {
      hide();
    }
  };

  return (
    <div className="ui-combo" ref={box} onKeyDown={open ? onOpenKey : undefined}>
      <select
        {...rest}
        ref={native}
        className="ui-combo__native"
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
      />
      <button
        id={id}
        ref={trigger}
        type="button"
        className={["ui-combo__trigger", className].filter(Boolean).join(" ")}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={searchable ? undefined : activeId}
        onClick={() => (open ? hide() : show())}
        onKeyDown={(event) => {
          if (!open && event.key === "ArrowDown") {
            event.preventDefault();
            show();
          }
        }}
      >
        {prefix}
        <span className="ui-combo__value">
          {options.find((o) => o.value === current)?.label ?? ""}
        </span>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <div className="ui-combo__panel" style={position}>
          {searchable ? (
            <input
              className="ui-input ui-combo__search"
              type="search"
              placeholder={searchLabel}
              aria-label={searchLabel}
              aria-controls={listId}
              aria-activedescendant={activeId}
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
            />
          ) : null}
          <ul id={listId} role="listbox" className="ui-combo__list" aria-label={ariaLabel}>
            {shown.map((option, i) => (
              <li
                key={option.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={option.value === current}
                aria-disabled={option.disabled || undefined}
                style={{ "--i": i } as CSSProperties}
                className={[
                  "ui-combo__option",
                  i === active ? "ui-combo__option--active" : "",
                  option.value === current ? "ui-combo__option--selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => !option.disabled && choose(option.value)}
              >
                {option.label}
              </li>
            ))}
            {shown.length === 0 ? <li className="ui-combo__empty">{emptyLabel}</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
