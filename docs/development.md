# Development

## Prerequisites (Windows)

| Tool    | Version                                     | Notes                                                                                                          |
| ------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Node.js | 24 LTS (22.12+ also accepted)               | `.nvmrc` = 24. Odd-numbered releases (23, 25) are not supported: they are short-lived and Vitest refuses them. |
| pnpm    | pinned in `package.json` (`packageManager`) | Via Corepack — do **not** install pnpm globally with a different version.                                      |
| Git     | ≥ 2.40                                      | `core.autocrlf=false` recommended; `.gitattributes` enforces LF.                                               |

Check your machine (read-only):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\doctor.ps1
```

Enable Corepack once (admin PowerShell may be needed):

```powershell
corepack enable
```

## First run

```bash
pnpm install
pnpm dev
```

| App     | URL                                                                  |
| ------- | -------------------------------------------------------------------- |
| web     | http://localhost:3000                                                |
| admin   | http://localhost:3001                                                |
| store   | http://localhost:3002                                                |
| gateway | http://localhost:3003/health · http://localhost:3003/v1/openapi.json |

No `.env.local` is needed for the smoke pages. When you need real services, copy
`apps/<app>/.env.example` to `apps/<app>/.env.local` and fill in real values (one database for every environment; `NEXT_PUBLIC_GOOGLE_CLIENT_ID` needs `http://localhost:3000` among the OAuth client's JavaScript origins).

Run one app: `pnpm --filter web dev` (or `admin`, `store`, `gateway`).

### Database from your computer (SSH tunnel)

MySQL on cPanel does not accept connections from the internet, and allowing an IP breaks with a
VPN or a changing IP. Reach it through SSH instead: a `Host ppidk-db` entry in `~/.ssh/config` with
`LocalForward 3307 localhost:3306` (the owner gives you the entry and the key), and `DATABASE_URL`
in `apps/<app>/.env.local` pointing to `127.0.0.1:3307`. `pnpm dev` opens the tunnel itself
(`scripts/db-tunnel.mjs`, reconnects after a drop, and still starts the apps when it cannot);
`pnpm --filter <app> dev` does not, so run `pnpm db:tunnel` beside it. The tunnel never prompts:
connect once with `ssh ppidk-db` to accept the host key, and load a key that has a passphrase into
`ssh-agent`. This is the live database: test with drafts and your own account.

## Commands

| Command                        | What it does                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------- |
| `pnpm dev`                     | All four apps in watch mode, plus the database tunnel                                              |
| `pnpm db:tunnel`               | Database tunnel only (beside `pnpm --filter <app> dev`)                                            |
| `pnpm build`                   | Production build of every app (Turborepo-cached)                                                   |
| `pnpm lint`                    | ESLint (type-aware) + architecture boundary check                                                  |
| `pnpm lint:boundaries`         | Boundary check only (`--graph` to print)                                                           |
| `pnpm typecheck`               | `tsc` in every workspace + root tests/scripts                                                      |
| `pnpm test`                    | Vitest: `tests/unit`, `tests/integration`, `tests/security` + 100% coverage check on security code |
| `pnpm test:security`           | Security tests only                                                                                |
| `pnpm test:e2e`                | Playwright smoke against production builds (run `pnpm build` first)                                |
| `pnpm format` / `format:check` | Prettier                                                                                           |
| `pnpm check:secrets`           | Secret scan of everything that would be committed                                                  |
| `pnpm verify`                  | Everything above, in CI order                                                                      |

## Tests

Test first, and test the system only: behaviour that users, other apps or stored data depend on.
Use the lowest level that proves it.

```text
tests/unit         pure rules: domain, permissions, audit/revert, env isolation, api keys, CSV/PDF output
tests/integration  guarded actions and server code with tests/support/fake-db.ts, gateway over HTTP, boundary check
tests/security     request guard, rate limit, origin, sanitization, sessions, errors, race conditions, pooling, N+1
tests/e2e          Playwright request-level smoke against built apps: status, headers, redirects (no browser)
```

- **Test:** domain rules, permissions and guarded actions, `src/server/**`, repositories, security
  code (100% coverage), and data the system hands out (CSV, PDF, public DTOs, query parsing).
- **Do not test UI:** components, CSS and design tokens, layout, animation and canvas maths, labels
  and translations, view models that only shape data for a page, browser-driven e2e, and checks that
  read `.tsx`/`.css` source. Look at the page instead.
- A rule worth testing that sits in a component moves to `packages/domain` or `src/server` first.

## Conventions

- Strict TypeScript; `any` is a lint error. Justify any `eslint-disable` inline.
- Server-only code in apps lives in `src/server/**` and starts with `import "server-only"`.
- Admin mutations are defined only with `createGuardedAction`.
- Money is integer minor units (`domain/store`).
- Telemetry: `npx turbo telemetry disable` and `npx next telemetry disable` if you prefer.
