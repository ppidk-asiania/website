"use client";

import Link from "next/link";
import { slugify } from "@website/domain/content";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CORE_UNIT_TYPES, type PublicOrgUnit } from "@website/domain/organizations";
import type { Dictionary } from "@/i18n/dictionaries";

type Org = Dictionary["about"]["org"];

/** The box breaks a name in two rows, at the space nearest its middle. */
function twoRows(name: string): string {
  const middle = name.length / 2;
  let cut = -1;
  for (let i = name.indexOf(" "); i !== -1; i = name.indexOf(" ", i + 1)) {
    if (cut === -1 || Math.abs(i - middle) < Math.abs(cut - middle)) cut = i;
  }
  return cut === -1 ? name : `${name.slice(0, cut)}\n${name.slice(cut + 1)}`;
}

const BAR = 24; // px: the sideways bar of a connector sits this far above the unit it leads to

/**
 * The organisation chart of the admin Structure (the active period). The core units sit in fixed places by type (Sekjen on top, the
 * executive secretary and treasurer arms, the directorates in a row) and who reports to whom comes from the tree. Hover, focus or tap a
 * unit to light up its line of command; the detail shows who it reports to and how many units it oversees. The lines are drawn between
 * the measured boxes, so the layout can be plain CSS (and AboutStory can draw them on scroll).
 */
export function OrgChart({
  units,
  org,
  year,
}: {
  units: readonly PublicOrgUnit[];
  org: Org;
  year: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  const ofType = (type: PublicOrgUnit["type"]) => units.find((u) => u.type === type);
  const under = (unit: PublicOrgUnit | undefined) =>
    unit ? units.filter((u) => u.parentId === unit.id) : [];
  const sekeks = ofType("sekretaris_eksekutif");
  const wasekeks = ofType("wakil_sekretaris_eksekutif");
  const bendahara = ofType("bendahara");
  const wabendahara = ofType("wakil_bendahara");
  const top = [ofType("sekretaris_jenderal"), ofType("wakil_sekretaris_jenderal")];
  // shortcut: units of other types, or under other units, are not drawn; give them a place here when the structure needs it
  const pair = under(wasekeks);
  const tail = under(wabendahara);
  const directorates = units.filter((u) => u.type === "direktorat");
  const shown = [
    ...top,
    sekeks,
    wasekeks,
    ...pair,
    bendahara,
    wabendahara,
    ...tail,
    ...directorates,
  ].filter((u): u is PublicOrgUnit => u !== undefined);
  const PARENT = new Map(
    shown.flatMap((u) =>
      shown.some((p) => p.id === u.parentId) ? [[u.id, u.parentId] as const] : [],
    ),
  );
  const EDGES = [...PARENT].flatMap(([id, parent]) => (parent ? [[id, parent] as const] : []));
  const names = new Map(shown.map((u) => [u.id, u.name]));
  const trail = (id: string): string[] => {
    const up: string[] = [];
    for (let unit: string | null | undefined = id; unit; unit = PARENT.get(unit)) up.push(unit);
    return up;
  };
  const kids = (id: string) => shown.filter((u) => PARENT.get(u.id) === id).map((u) => u.id);
  const depth = (id: string) => trail(id).length - 1;
  /** The order AboutStory draws the units in: level by level, the directorates last. */
  const step = (id: string) => (directorates.some((u) => u.id === id) ? 5 : depth(id));

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const draw = () => {
      for (const [id, parent] of EDGES) {
        const from = element.querySelector<HTMLElement>(`.site-about__node[data-id="${parent}"]`);
        const to = element.querySelector<HTMLElement>(`.site-about__node[data-id="${id}"]`);
        const line = element.querySelector(`.site-about__org-line[data-id="${id}"]`);
        if (!from || !to || !line) continue;
        const x1 = from.offsetLeft + from.offsetWidth / 2;
        const y1 = from.offsetTop + from.offsetHeight;
        const x2 = to.offsetLeft + to.offsetWidth / 2;
        const bar = to.offsetTop - Math.min(BAR, (to.offsetTop - y1) / 2);
        line.setAttribute("d", `M${x1} ${y1}V${bar}H${x2}V${to.offsetTop}`);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- EDGES is rebuilt every render from `units`
  }, [units]);

  const lit = new Set<string>(active ? [...trail(active), ...kids(active)] : []);
  const parent = active ? (PARENT.get(active) ?? null) : null;
  const below = active ? kids(active).length : 0;

  const label = (id: string) => names.get(id) ?? "";

  const unit = ({ id, name, type }: PublicOrgUnit) => (
    <Link
      key={id}
      // the six core units share one page; every other unit has its own
      href={`/about/structure/${year}/${
        CORE_UNIT_TYPES.some((t) => t === type) ? "core" : slugify(name)
      }`}
      data-id={id}
      data-step={step(id)}
      className={`site-about__node${depth(id) < 2 ? " is-lead" : ""}${lit.has(id) ? " is-lit" : ""}${active === id ? " is-active" : ""}`}
      style={{ "--depth": depth(id) } as CSSProperties}
      aria-current={active === id ? "true" : undefined}
      onPointerEnter={() => setActive(id)}
      onFocus={() => setActive(id)}
    >
      {twoRows(name)}
    </Link>
  );

  return (
    <div ref={stage} className={`site-about__org-stage${active ? " has-active" : ""}`}>
      <svg className="site-about__org-lines" aria-hidden="true">
        {EDGES.map(([id, from]) => (
          <path
            key={id}
            data-id={id}
            pathLength={1}
            className={`site-about__org-line${lit.has(id) && lit.has(from) ? " is-lit" : ""}`}
          />
        ))}
      </svg>

      <aside className="site-about__org-detail" aria-live="polite">
        {active ? (
          <>
            <h3>{label(active)}</h3>
            <p>
              {parent ? (
                <>
                  {org.reportsTo}{" "}
                  <button type="button" onClick={() => setActive(parent)}>
                    {label(parent)}
                  </button>
                </>
              ) : (
                org.top
              )}
            </p>
            {below > 0 ? (
              <p>
                {org.oversees} {below} {below === 1 ? org.unit : org.units}
              </p>
            ) : null}
          </>
        ) : (
          <p>{org.hint}</p>
        )}
      </aside>

      <div className="site-about__org-top">{top.filter((u) => u !== undefined).map(unit)}</div>
      <div className="site-about__org-arm site-about__org-arm--left">
        {sekeks && unit(sekeks)}
        {wasekeks && unit(wasekeks)}
        <div className="site-about__org-pair">{pair.map(unit)}</div>
      </div>
      <div className="site-about__org-arm site-about__org-arm--right">
        {bendahara && unit(bendahara)}
        {wabendahara && unit(wabendahara)}
        {tail.map(unit)}
      </div>
      <div className="site-about__org-dirs">{directorates.map(unit)}</div>
    </div>
  );
}
