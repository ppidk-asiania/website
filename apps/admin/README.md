# admin

Staff administration for content, events, organisations, people and roles, and audit.

## Responsibilities

- CMS: articles, galleries, events, newsletter, forms, sponsors, opportunities, home page texts
- Organization: periods, units, chapters, recruitment, letters and certificates, documents, inventory
- Planning: OKR, programmes, LPJ, finance, meetings, Zoom bookings
- Role Manager (people, invites and roles), audit log and 14-day revert
- Tools: QR codes, short links, calendar feed; API keys for the gateway

## Structure

| Path                                 | Purpose                                                                                                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                           | Pages (App Router). Partial Prerendering: data-free shell; session parts stream in `<Suspense>`.                                                               |
| `src/app/(panel)/layout.tsx`         | Every staff page: the side panel (`src/components/admin-sidebar.tsx`), see [docs/side-panel.md](docs/side-panel.md).                                           |
| `src/navigation.ts`                  | Side panel pages, in order, with the permission each one needs.                                                                                                |
| `src/proxy.ts`                       | Runs before every request: origin check, per-IP rate limit, private caching, sign-in redirect without a session cookie (`src/server/request-guard.ts`).        |
| `src/app/health/route.ts`            | `GET /health` → `{"status":"ok"}` for uptime checks (no database call, no sign-in).                                                                            |
| `src/app/api/session/route.ts`       | Sign-out (sign-in happens on web) — clears the shared session cookie (`src/server/session.ts`).                                                                |
| `src/server/context.ts`              | `getAdminViewer()` / `getPrincipal()` — session cookie → sign-in account → roles in MySQL; staff only. `requireAdminViewer(path, permission)` gates each page. |
| `src/server/guarded-action.ts`       | `createGuardedAction()` — the only way to write an admin mutation.                                                                                             |
| `src/server/accounts.ts`, `roles.ts` | Role Manager actions: people, invites, roles (rules + audit), see [docs/users-and-roles.md](docs/users-and-roles.md).                                          |
| `src/server/stores.ts`, `wiring.ts`  | MySQL stores, files and sign-in account operations, wired once per process.                                                                                    |
| `src/server/user-directory.ts`       | uid → account status + roles from MySQL (`@website/db`); no record or no staff role = no access.                                                               |

## Rules

- Domain `admin.ppiasiania.id`, local port **3001**.
- Only accounts with a staff role (`admin.access`) get in; members and customers are refused.
- Every mutation: authenticate → validate → authorize → domain logic → audit (same transaction).
- Never reads or writes the database from the browser.

## Commands

```bash
pnpm --filter admin dev     # http://localhost:3001
pnpm --filter admin build
pnpm --filter admin lint
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
