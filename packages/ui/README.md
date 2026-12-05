# @website/ui

Shared presentational React components.

## Responsibilities

- Layout and small UI building blocks used by web, admin and store

## Structure

| Export                          | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`                      | Page layout with title                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `StatusBadge`                   | Small status label                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ErrorPage`                     | Shared 403/404/410/500/offline page ([docs](docs/error-pages.md))                                                                                                                                                                                                                                                                                                                                                                                 |
| `RouteProgress`                 | Top loading bar while a link loads its page (`NavigationProgress` fed by the Next.js router); mount once in each app's root layout inside `<Suspense>`                                                                                                                                                                                                                                                                                            |
| `CountryMap`                    | Draggable, zoomable map of the Asia–Oceania countries (pinch, wheel, + − ⟲); a click or Enter chooses a country, `fitTo(code)` zooms it to 50%. Zoom buttons, reset and `fitTo` glide (off with reduced motion); hover outlines the country; an invisible 16 px hit area around each country (small ones on top) makes islands easy to click. Used by web `/map` and the admin chapter form; shapes in `map-countries.ts`, maths in `map-view.ts` |
| `useMapView(frame, initial)`    | The camera of a map svg: wheel and pinch zoom, drag to pan (`dragged()` tells a drag from a click), animated `glideTo`; `frame` = start view, bounds, max zoom (`MapFrame`, `fitView`). `CountryMap` and web's Get started Indonesia map (`regency-map.tsx`, same `.ui-map*` look) both use it; maths in `map-view.ts`                                                                                                                            |
| `PageScrollbar`                 | The page's scrollbar as a thin handle floating over the content (the browser's column is hidden while it runs), so headers, footers and backgrounds reach the window edge on Windows too; drag to scroll. Mount once in each root layout                                                                                                                                                                                                          |
| `SmoothScroll`                  | Smooth page scrolling with GSAP for mouse wheel and trackpad: it eases the browser's own scroll position, so sticky/fixed elements, ScrollTrigger, anchors, keys and touch keep working; scrolling boxes inside the page stay native. Off with reduced motion and on touch screens. Mount once in each root layout                                                                                                                                |
| `sendWithProgress`              | POST a file and report how much is sent (XMLHttpRequest: `fetch` cannot report upload progress); optional cancel through an `AbortSignal`                                                                                                                                                                                                                                                                                                         |
| `UploadBar`                     | "Uploading… n%" + bar (+ X when the upload can be cancelled) under an upload control; labels from the app                                                                                                                                                                                                                                                                                                                                         |
| `initials`, `shortName`         | Avatar initials ("NK") and a name cut to 13 characters + "..." when over 16                                                                                                                                                                                                                                                                                                                                                                       |
| `./map-countries`, `./map-view` | The `CountryMap` shapes (Natural Earth, Mercator) and maths as subpaths, for loading on demand; web's home/about globe reads them                                                                                                                                                                                                                                                                                                                 |
| `./styles.css`                  | Design tokens and base styles ([docs](docs/design-tokens.md))                                                                                                                                                                                                                                                                                                                                                                                     |

## Rules

- Components never fetch data, read env or make authorization decisions (`sendWithProgress` only sends what the caller gives it).
- Only Next.js apps use this package (`next` is a peer dependency, for `RouteProgress`).
- Colours, type, spacing, radius and shadows come from `styles.css` tokens — no hardcoded values.

## Commands

```bash
pnpm --filter @website/ui lint
pnpm --filter @website/ui typecheck
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
