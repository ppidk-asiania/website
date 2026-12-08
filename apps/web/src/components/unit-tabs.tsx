"use client";

import { useState, type ReactNode } from "react";

/**
 * The tabs of a unit page: every panel is rendered once by the server and a tab only shows one of them,
 * so switching never asks the server for the page again. The address keeps `?d=<n>` (replaceState) so a tab can still be linked.
 */
export function UnitTabs({
  label,
  tabs,
  panels,
  initial,
}: {
  label: string;
  tabs: readonly string[];
  panels: readonly ReactNode[];
  initial: number;
}) {
  const [current, setCurrent] = useState(initial);
  const hrefOf = (i: number) => (i > 0 ? `?d=${i}` : "?");
  return (
    <>
      {tabs.length > 1 ? (
        <nav className="site-unit__tabs" aria-label={label}>
          {tabs.map((text, i) => (
            <a
              key={text + i}
              href={hrefOf(i)}
              aria-current={i === current ? "page" : undefined}
              onClick={(event) => {
                event.preventDefault();
                setCurrent(i);
                window.history.replaceState(null, "", hrefOf(i));
              }}
            >
              {text}
            </a>
          ))}
        </nav>
      ) : null}
      <div className="site-unit__box">
        {panels.map((panel, i) => (
          <div key={i} className="site-unit__panel" hidden={i !== current}>
            {panel}
          </div>
        ))}
      </div>
    </>
  );
}
