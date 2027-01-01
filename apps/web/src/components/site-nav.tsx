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
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from "react";

type Link = readonly [href: string, text: string];

// Hover intent for "More": the pointer is sampled every HOVER_TICK_MS; the panel opens once the last HOVER_POINTS
// samples show it has stopped (travel <= HOVER_SETTLED_PX), so sweeping across the button does not open it.
const HOVER_TICK_MS = 50;
const HOVER_POINTS = 5;
const HOVER_SETTLED_PX = 12;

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
  // null until measured: the server cannot know the width, so globals.css picks the row or the burger by screen size.
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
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
  const hover = useRef({ over: false, x: 0, y: 0, tick: 0, leave: 0 });

  const place = useCallback((li: HTMLElement | null, on: boolean) => {
    setLine((value) =>
      li ? { x: li.offsetLeft, w: li.offsetWidth, on } : { ...value, on: false },
    );
  }, []);
  const currentItem = useCallback(
    () =>
      listRef.current?.querySelector('[aria-current="page"], [data-current]')?.closest("li") ??
      null,
    [],
  );
  const restLine = useCallback(() => place(currentItem(), false), [place, currentItem]);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- measures the DOM after navigation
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
    const inner = root.parentElement;
    if (!inner) return;
    // The room left for the links is the header's width minus its other items (logo, account), so it does not
    // depend on this nav's own size, which in burger mode is only the burger.
    const measure = () => {
      const style = getComputedStyle(inner);
      const others = Array.from(inner.children).filter((child) => child !== root);
      const taken = others.reduce((sum, child) => sum + (child as HTMLElement).offsetWidth, 0);
      const room =
        inner.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        taken -
        (parseFloat(style.columnGap) || 0) * others.length;
      setCollapsed(list.offsetWidth > room);
      restLine();
    };
    measure();
    const observer = new ResizeObserver(measure);
    const watchChildren = () => {
      observer.disconnect();
      observer.observe(inner);
      observer.observe(list);
      Array.from(inner.children).forEach((child) => observer.observe(child));
    };
    watchChildren();
    // The account swaps from its placeholder to the real one after the session check.
    const swaps = new MutationObserver(() => {
      watchChildren();
      measure();
    });
    swaps.observe(inner, { childList: true });
    return () => {
      observer.disconnect();
      swaps.disconnect();
    };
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

  // Mouse only (touch keeps tap-to-toggle). Leaving both the button and the panel closes after one tick, which also
  // bridges the small gap between them.
  const stopHover = useCallback(() => {
    window.clearInterval(hover.current.tick);
    window.clearTimeout(hover.current.leave);
  }, []);
  useEffect(() => stopHover, [stopHover]);
  const hoverMove = (event: ReactPointerEvent) => {
    hover.current.x = event.clientX;
    hover.current.y = event.clientY;
  };
  const hoverEnter = (event: ReactPointerEvent) => {
    if (event.pointerType !== "mouse") return;
    stopHover();
    hoverMove(event);
    hover.current.over = true;
    if (open) return;
    let prev: { x: number; y: number } | undefined;
    const steps: number[] = [];
    hover.current.tick = window.setInterval(() => {
      const { x, y } = hover.current;
      if (prev) steps.push(Math.hypot(x - prev.x, y - prev.y));
      prev = { x, y };
      const last = steps.slice(-(HOVER_POINTS - 1));
      if (last.length === HOVER_POINTS - 1 && last.reduce((a, b) => a + b) <= HOVER_SETTLED_PX) {
        window.clearInterval(hover.current.tick);
        setOpen(true);
      }
    }, HOVER_TICK_MS);
  };
  const hoverLeave = (event: ReactPointerEvent) => {
    if (event.pointerType !== "mouse") return;
    stopHover();
    hover.current.over = false;
    hover.current.leave = window.setTimeout(() => {
      if (!hover.current.over) setOpen(false);
    }, HOVER_TICK_MS);
  };

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const item = ([href, text]: Link) => (
    <li key={href}>
      <a href={href} aria-current={isCurrent(href) ? "page" : undefined}>
        {text}
      </a>
    </li>
  );
  const storeItem = store && item(store);
  // "More" gets no underline of its own: the line stays under the current page's link.
  const showLine = (event: SyntheticEvent) => {
    const li = (event.target as HTMLElement).closest("li");
    place(li?.contains(moreRef.current) ? currentItem() : li, true);
  };

  return (
    <nav
      ref={rootRef}
      aria-label={label}
      className="site-header__menu"
      data-collapsed={collapsed || undefined}
      data-unmeasured={collapsed === null || undefined}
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
              onPointerEnter={hoverEnter}
              onPointerMove={hoverMove}
              onPointerLeave={hoverLeave}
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
      {collapsed !== false && (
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
        <div
          id={panelId}
          className="site-header__panel"
          onPointerEnter={hoverEnter}
          onPointerLeave={hoverLeave}
        >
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
