import Form from "next/form";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { FieldIcon } from "@/components/site-field-icon";
import { SitePager } from "@/components/site-pager";
import { SubmitOnChangeSelect } from "@/components/submit-on-change-select";
import type { Dictionary } from "@/i18n/dictionaries";
import { EVENT_CATEGORIES, type EventCategory } from "@/lib/event-query";

type Icon = ComponentProps<typeof FieldIcon>["name"];

export interface Pill {
  key: string;
  label: string;
  href: string;
  active: boolean;
}

/** The shell of every public list page: black page, hero, one column. */
export function ListPage({ hero, children }: { hero: ReactNode; children: ReactNode }) {
  return (
    <main className="site-lists site-lists--news site-lists--dark">
      {hero}
      <div className="site-lists__inner">{children}</div>
    </main>
  );
}

/**
 * The filter bar. Dropdowns apply on change and the chips are links; neither reloads the page or
 * scrolls it. `state` (the current query) re-keys the form so its fields follow the URL again
 * after Clear or Back.
 */
export function FilterBar({
  action,
  state,
  submitLabel,
  pills,
  clear,
  children,
}: {
  action: string;
  state: unknown;
  submitLabel?: string;
  pills?: readonly Pill[];
  clear?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Form className="site-lists__bar" action={action} scroll={false} key={JSON.stringify(state)}>
      <div className="site-lists__fields">
        {children}
        {submitLabel && (
          <button className="site-lists__bar-submit" type="submit">
            {submitLabel}
          </button>
        )}
      </div>
      {pills && (
        <div className="site-lists__pills">
          {pills.map((pill) => (
            <Link
              className="site-lists__pill"
              aria-current={pill.active ? "true" : undefined}
              href={pill.href}
              scroll={false}
              key={pill.key}
            >
              {pill.label}
            </Link>
          ))}
          {clear && (
            <Link href={action} className="site-lists__bar-clear" scroll={false}>
              {clear}
            </Link>
          )}
        </div>
      )}
    </Form>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="site-lists__field">
      <span className="site-lists__field-label">{label}</span>
      <span className="site-lists__field-controls">{children}</span>
    </label>
  );
}

function FilterBox({ icon, children }: { icon: Icon; children: ReactNode }) {
  return (
    <span className="site-lists__box">
      <FieldIcon name={icon} className="site-lists__box-icon" />
      {children}
    </span>
  );
}

/** A dropdown field. `all` adds the empty "everything" option; `children` sit after the dropdown. */
export function FilterChoice<T extends string>({
  icon,
  label,
  name,
  value,
  all,
  options,
  labelOf,
  children,
}: {
  icon: Icon;
  label: string;
  name: string;
  value: string;
  all?: string;
  options: readonly T[];
  labelOf?: (option: T) => string;
  children?: ReactNode;
}) {
  return (
    <FilterField label={label}>
      <FilterBox icon={icon}>
        <SubmitOnChangeSelect className="ui-input" name={name} defaultValue={value}>
          {all !== undefined && <option value="">{all}</option>}
          {options.map((option) => (
            <option key={option} value={option}>
              {labelOf?.(option) ?? option}
            </option>
          ))}
        </SubmitOnChangeSelect>
      </FilterBox>
      {children}
    </FilterField>
  );
}

/** A bare input in a filter box (the custom date range). */
export function FilterInput({ icon, ...props }: { icon: Icon } & ComponentProps<"input">) {
  return (
    <FilterBox icon={icon}>
      <input className="ui-input" {...props} />
    </FilterBox>
  );
}

/** The search field: sends `q` when Enter is pressed. */
export function FilterSearch({ label, ...props }: { label: string } & ComponentProps<"input">) {
  return (
    <FilterField label={label}>
      <FilterInput icon="search" type="search" name="q" {...props} />
    </FilterField>
  );
}

/** The category chips of Events and Gallery; `hrefOf(null)` is the link that clears the category. */
export function eventCategoryPills(
  t: Dictionary["events"],
  current: EventCategory | null,
  hrefOf: (category: EventCategory | null) => string,
): Pill[] {
  return EVENT_CATEGORIES.map((category) => {
    const active = (current ?? "all") === category;
    return {
      key: category,
      label: category === "all" ? t.allTypes : t.types[category],
      href: hrefOf(active ? null : category),
      active,
    };
  });
}

/** The cards of a list, or its empty message, and the pager. */
export function ListResults({
  count,
  empty,
  page,
  pages,
  hrefOf,
  label,
  children,
}: {
  count: number;
  empty: string;
  page: number;
  pages: number;
  hrefOf: (page: number) => string;
  label: string;
  children: ReactNode;
}) {
  return (
    <>
      {count === 0 ? <p className="site-muted">{empty}</p> : children}
      {pages > 1 && <SitePager page={page} pages={pages} hrefOf={hrefOf} label={label} />}
    </>
  );
}
