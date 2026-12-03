"use client";

import { usePathname } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type SyntheticEvent,
} from "react";

type Link = readonly [href: string, text: string];

type Props = {
  label: string;
  menu: string;
  more: string;
  /** Always-visible links (inline while they fit). */
  links: readonly Link[];
  /** Links kept in the "More" dropdown. */
  moreLinks: readonly Link[];
  /** The store link, shown after `links`; first in the burger menu. */
  store: Link | null;
  /** Only in the burger menu: the logo already links home on wide screens. */
  home: Link;
};

export function SiteNav(props: Props) {
  return (
    <Suspense fallback={<NavMenu {...props} pathname="" />}>
      <CurrentNavMenu {...props} />
    </Suspense>
  );
}

function CurrentNavMenu(props: Props) {
  return <NavMenu {...props} pathname={usePathname()} />;
}

/** Inline links + "More" while the links fit the space left by the logo and account; otherwise one burger menu. */
function NavMenu({
  label,
  menu,
  more,
  links,
  moreLinks,
  store,
  home,
  pathname,
}: Props & { pathname: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  // The sliding underline: shown under the hovered/focused link, parked under the current page's link otherwise (the
  // CSS mark on that link is the resting underline, so it is there before this script runs). It animates only after
  // the first placement, so a page load does not sweep it in from the left.
  const [line, setLine] = useState({ x: 0, w: 0, on: false });
  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const place = useCallback((li: HTMLElement | null, on: boolean) => {
    setLine((value) =>
      li ? { x: li.offsetLeft, w: li.offsetWidth, on } : { ...value, on: false },
    );
  }, []);
  const restLine = useCallback(
    () =>
      place(
        listRef.current?.querySelector('[aria-current="page"], [data-current]')?.closest("li") ??
          null,
        false,
      ),
    [place],
  );

  useLayoutEffect(() => {
    restLine();
  }, [pathname, restLine]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // The inline list keeps its natural width (hidden when collapsed), so it is measured in both modes.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const list = listRef.current;
    if (!root || !list) return;
    const measure = () => {
      setCollapsed(list.offsetWidth > root.clientWidth);
      restLine();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(list);
    return () => observer.disconnect();
  }, [restLine]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      (collapsed ? burgerRef : moreRef).current?.focus();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, collapsed]);

  // The open burger menu fills the screen: the page behind it must not scroll (it would hide the header).
  useEffect(() => {
    if (!(open && collapsed)) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, collapsed]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const item = ([href, text]: Link) => (
    <li key={href}>
      <a href={href} aria-current={isCurrent(href) ? "page" : undefined}>
        {text}
      </a>
    </li>
  );
  const storeItem = store && item(store);
  const showLine = (event: SyntheticEvent) =>
    place((event.target as HTMLElement).closest("li"), true);

  return (
    <nav
      ref={rootRef}
      aria-label={label}
      className="site-header__menu"
      data-collapsed={collapsed || undefined}
    >
      <div className="site-header__row">
        <ul
          ref={listRef}
          className="site-header__nav"
          onPointerOver={showLine}
          onFocus={showLine}
          onPointerLeave={restLine}
          onBlur={restLine}
        >
          {links.map(item)}
          {storeItem}
          <li>
            <button
              ref={moreRef}
              type="button"
              className="site-header__more"
              data-current={moreLinks.some(([href]) => isCurrent(href)) || undefined}
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={() => setOpen((value) => !value)}
            >
              {more}
              <svg
                className="site-account-arrow"
                viewBox="0 0 16 16"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m4 6 4 4 4-4" />
              </svg>
            </button>
          </li>
        </ul>
        <span
          aria-hidden="true"
          className="site-header__line"
          data-on={line.on || undefined}
          data-ready={ready || undefined}
          style={{ "--x": `${line.x}px`, "--w": `${line.w}px` } as CSSProperties}
        />
      </div>
      {collapsed && (
        <button
          ref={burgerRef}
          type="button"
          className="site-header__burger"
          aria-label={menu}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          <svg
            className="site-account-arrow"
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M2.5 4.5h11" />
            <path d="M2.5 8h11" />
            <path d="M2.5 11.5h11" />
          </svg>
        </button>
      )}
      {open && (
        <div id={panelId} className="site-header__panel">
          {collapsed && (
            <ul>
              {storeItem}
              {item(home)}
              {links.map(item)}
            </ul>
          )}
          <ul>{moreLinks.map(item)}</ul>
        </div>
      )}
    </nav>
  );
}
