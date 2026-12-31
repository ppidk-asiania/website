<div align="center">

# PPIDK Asia dan Oseania Website

The official web platform of PPIDK Asia dan Oseania: public website, member accounts,
administration, online store and a public API — in one TypeScript monorepo.

[![CI](https://github.com/ppidk-asiania/website/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/ppidk-asiania/website/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-24%20LTS-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)

</div>

---

## Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Workspaces](#workspaces)
- [Getting started](#getting-started)
- [Commands](#commands)
- [Branches and environments](#branches-and-environments)
- [Documentation](#documentation)
- [Engineering rules](#engineering-rules)

## Overview

| Application | Audience                                           | Domain                | Local port |
| ----------- | -------------------------------------------------- | --------------------- | ---------- |
| **Web**     | Public visitors and signed-in members              | `ppiasiania.id`       | 3000       |
| **Admin**   | Staff: content, events, members, users, audit      | `admin.ppiasiania.id` | 3001       |
| **Store**   | Customers: online store (skeleton, not open yet)   | `store.ppiasiania.id` | 3002       |
| **Gateway** | Third-party systems (REST API `/v1`), e-mail relay | `api.ppiasiania.id`   | 3003       |

Each application is deployed and fails independently: an admin or store outage never takes down
the public website.

## Architecture

```text
   web            admin           store           gateway
 (Next.js)      (Next.js)       (Next.js)        (Hono)
     │              │               │               │
     └──────────────┴───────┬───────┴───────────────┘
                            │  in-process imports (no shared API service)
       @website/* packages: domain · db · auth · permissions · audit
                            contracts · apikeys · email · ui · observability · config
                            │
     Sign in with Google · MySQL on cPanel (all data, accounts, uploaded files)
     E-mail: web and admin → gateway → SMTP (Google Workspace)
```

- **Data** — MySQL 8 on the cPanel host for everything, uploaded files included; browsers never access it directly.
- **Identity** — one user pool in MySQL for staff, members and customers: Google (Google Identity Services), e-mail + password or passkey, one signed session cookie for every app.
- **Access** — role-based access control (RBAC) evaluated on the server for every request.
- **Boundaries** — enforced by tooling (`pnpm lint`), not only by convention.

Details: [docs/architecture.md](docs/architecture.md).

## Workspaces

| Workspace                                                    | Responsibility                                                        |
| ------------------------------------------------------------ | --------------------------------------------------------------------- |
| [`apps/web`](apps/web/README.md)                             | Public website and member self-service                                |
| [`apps/admin`](apps/admin/README.md)                         | Staff administration                                                  |
| [`apps/store`](apps/store/README.md)                         | Online store                                                          |
| [`apps/gateway`](apps/gateway/README.md)                     | Third-party API and e-mail relay                                      |
| [`packages/domain`](packages/domain/README.md)               | Business rules (framework-free)                                       |
| [`packages/db`](packages/db/README.md)                       | MySQL and file access, per application role                           |
| [`packages/auth`](packages/auth/README.md)                   | Identity verification and sessions                                    |
| [`packages/permissions`](packages/permissions/README.md)     | Roles, permissions, authorization checks                              |
| [`packages/audit`](packages/audit/README.md)                 | Append-only audit log and revert rules                                |
| [`packages/contracts`](packages/contracts/README.md)         | Public API request/response schemas                                   |
| [`packages/apikeys`](packages/apikeys/README.md)             | API keys, scopes and rate limiting for the gateway                    |
| [`packages/email`](packages/email/README.md)                 | Email sending (SMTP on the gateway, gateway client for web and admin) |
| [`packages/pdf`](packages/pdf/README.md)                     | PDF and QR rendering for letters and certificates                     |
| [`packages/ui`](packages/ui/README.md)                       | Shared React components                                               |
| [`packages/observability`](packages/observability/README.md) | Structured logging and security events                                |
| [`packages/security`](packages/security/README.md)           | Rate limiting, origin checks, sanitization, safe errors               |
| [`packages/config`](packages/config/README.md)               | Environment validation and shared TypeScript configs                  |

## Getting started

**Requirements:** Node.js 24 LTS, Git, and Corepack (bundled with Node). On Windows, check your
machine with `powershell -ExecutionPolicy Bypass -File scripts\doctor.ps1`.

```bash
corepack enable      # once per machine; provides the pinned pnpm version
pnpm install
pnpm dev             # starts all four applications and the database tunnel
```

No `.env` file is needed for the start pages. To connect real services, copy
`apps/<app>/.env.example` to `apps/<app>/.env.local` and fill in the values. The database is reached
through an SSH tunnel and is the **live** one: test with drafts and your own account.
See [docs/development.md](docs/development.md).

## Commands

| Command              | Purpose                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `pnpm dev`           | Run all applications in watch mode (`pnpm --filter web dev` for one)                 |
| `pnpm db:tunnel`     | Database tunnel only (`pnpm dev` already opens it)                                   |
| `pnpm verify`        | Everything CI runs: format, lint, typecheck, tests, build, secret scan               |
| `pnpm test`          | Unit, integration and security tests (Vitest) + 100% coverage check on security code |
| `pnpm test:security` | Security tests only                                                                  |
| `pnpm test:e2e`      | Smoke tests against production builds (Playwright)                                   |
| `pnpm lint`          | ESLint and the architecture boundary check                                           |
| `pnpm typecheck`     | TypeScript in every workspace                                                        |
| `pnpm build`         | Production build of every application                                                |
| `pnpm format`        | Format with Prettier                                                                 |

## Branches and environments

| Branch    | Environment               |
| --------- | ------------------------- |
| `dev`     | Development (merged work) |
| `staging` | Staging (release test)    |
| `prod`    | Production (live)         |

Work in your own branch from `dev`, named `<your name>/<feature>`, and open a pull request into
`dev`. Releases are promoted by pull request `dev → staging → prod`. There is **one** MySQL
database (with the one user pool) for every environment, so your laptop works on the live data too.
See [docs/deployment.md](docs/deployment.md) and [docs/environment.md](docs/environment.md).

## Documentation

- **Project-wide guides** live in [`docs/`](docs/README.md): architecture, development,
  environments, deployment, security and disaster recovery.
- **Feature documentation** lives next to the code, in each workspace's own `docs/` folder
  (for example [`packages/domain/docs`](packages/domain/docs/README.md)).
- Each workspace has a `README.md` describing what it owns and how to use it.

## Engineering rules

1. Reuse before adding; keep changes small and consistent with the existing code.
2. Write the test first, then the implementation; run `pnpm verify` before pushing.
3. Authorization is always checked on the server — never trust the browser.
4. Never commit secrets, `.env` files or service-account keys.
5. Update the relevant README or feature doc in the same commit as the change.

Full rules for contributors and AI assistants: [AGENTS.md](AGENTS.md).
