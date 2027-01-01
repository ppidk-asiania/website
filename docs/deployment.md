# Deployment

## Boundaries

All four apps run on **DomaiNesia cPanel** (Setup Node.js App = CloudLinux + Passenger), one
Node.js app per deployable, each with its own (sub)domain, environment variables, MySQL user and
restart. There are no preview deployments.

| App     | Domain             | Built where                                  | Runs             |
| ------- | ------------------ | -------------------------------------------- | ---------------- |
| web     | main domain        | GitHub Actions (`NEXT_OUTPUT=standalone`)    | `server.js`      |
| admin   | `admin.` subdomain | GitHub Actions (`NEXT_OUTPUT=standalone`)    | `server.js`      |
| store   | `store.` subdomain | GitHub Actions (`NEXT_OUTPUT=standalone`)    | `server.js`      |
| gateway | `api.` subdomain   | GitHub Actions (tsup + `pnpm deploy --prod`) | `dist/server.js` |

Shared hosts often have a glibc older than the Next.js compiler needs (the build fails with
`GLIBC_2.29 not found`), so all four apps are built in GitHub Actions and uploaded to `~/apps/<app>`
(`scripts/deploy-cpanel.sh apps`). Nothing is built on the server.

What Passenger means for the code:

- Passenger may stop an idle app and may run **more than one process**. Nothing that must be
  shared lives in memory (rate-limit counters are in MySQL); small per-process caches are fine.
- No background workers or timers: work without a visitor runs through [cron jobs](#scheduled-jobs-cpanel-cron-jobs).
- `"use cache"` entries live in one process, so `revalidateTag()` clears only the process that ran
  it. Public lists use `cacheLife("minutes")` at most (gone after 5 minutes in web); revalidation is a speed-up, not the guarantee.
- Restart = touch `tmp/restart.txt` in the app root (`scripts/deploy-cpanel.sh` does it).

## Branches and flow

Three long-lived branches, plus one short-lived branch per feature or fix.

| Branch                  | Purpose                                                            | Deploys to                                                             |
| ----------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `<your name>/<feature>` | One feature or fix, created from `dev` (e.g. `pradipta/zoom-link`) | nothing (check locally: `pnpm dev`)                                    |
| `dev`                   | Finished work, merged by PR                                        | nothing                                                                |
| `staging`               | Release candidate, tested by the team                              | nothing (`staging.*` apps are optional and not in the deploy workflow) |
| `prod`                  | What is live (default branch)                                      | cPanel production apps                                                 |

```text
<your name>/<feature> ─PR─▶ dev ─PR─▶ staging ─PR─▶ prod ─▶ GitHub Actions (web, admin, store, gateway)
CI runs on every PR and on every push to dev, staging and prod:
format, lint+boundaries, typecheck, test, build, secrets
```

- Run `pnpm verify` before you open a PR; CI re-checks it. The e2e smoke tests are not in CI: run
  `pnpm build`, then `pnpm test:e2e`.
- Open the PR into `dev`. GitHub suggests `prod` (the default branch), so check the base branch.
  Pradipta reviews it; the director or vice director can also approve.
- Never push directly to `dev`, `staging` or `prod`.
- CI and the deploy are separate workflows: a failed CI does not stop a deploy. Merge only when the
  checks are green.
- `staging` and `prod` change only through a PR from the branch before them
  (`dev → staging`, `staging → prod`).
- Urgent fix: use the same flow, a short branch into `dev`, then the same two PRs.
- GitHub protection: `staging` and `prod` require a PR + the **CI** check (plus ≥ 1 approval on
  `prod`); all three block force pushes and deletion.
- Dependency updates are done by hand (no Dependabot version-update branches).
- Every environment uses the live database and its accounts: test with drafts and your own account, and keep
  `MESSAGING_MODE=log` outside production.

## One-time setup

Needs: **Setup Node.js App** offering Node 22.12 or newer, and a host that accepts SSH logins from
GitHub's servers.

1. Create a key in **SSH Access** (no passphrase) and Authorize it. GitHub uses it to
   log in and upload. In GitHub → repository → Settings → Secrets and variables → Actions add:

| Name                 | Kind     | Value                                                |
| -------------------- | -------- | ---------------------------------------------------- |
| `CPANEL_SSH_KEY`     | Secret   | the private key from step 1                          |
| `CPANEL_HOST`        | Variable | `<cpanel user>@<server host name>`                   |
| `CPANEL_SSH_PORT`    | Variable | only if the host does not use port 22                |
| `CPANEL_KNOWN_HOSTS` | Variable | output of `ssh-keyscan -p <port> <server host name>` |

Also add these two as **Variables** (public values, not secret): `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and
`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`. The browser bundles are built with them.

2. Deploy once (see "Every release") so the app folders exist.
3. **Setup Node.js App** → Create one app per row (Node 22+, mode Production). Paths are relative
   to your home folder. Do **not** click "Run NPM Install". If Create or a Node version change fails
   with "Dependency preparation failed", move the app root's `node_modules` and `package.json` aside
   (e.g. to `../nm-hold`), create the app, remove the `node_modules` link cPanel made, and move them back:
   the uploaded folders already hold every dependency.

| App     | Application root        | Startup file     | URL                |
| ------- | ----------------------- | ---------------- | ------------------ |
| web     | `apps/web/apps/web`     | `server.js`      | main domain        |
| admin   | `apps/admin/apps/admin` | `server.js`      | `admin.` subdomain |
| store   | `apps/store/apps/store` | `server.js`      | `store.` subdomain |
| gateway | `apps/gateway`          | `dist/server.js` | `api.` subdomain   |

4. Add each app's variables from its `.env.example` in the app's screen (see
   [environment.md](environment.md)): `APP_ENV=production`, real `https://` URLs, the same
   `SESSION_COOKIE_DOMAIN` and `SESSION_SECRET` for web, admin and store. Never put them in the repository.

5. **SSL/TLS Status** → run AutoSSL for the main domain and the `admin.`, `store.` and `api.`
   subdomains (webhooks and cron calls need a valid certificate on `admin.`).

6. **MySQL Databases** (once): create one database (e.g. `<cpanel>_ppidk`) and one user per app
   (`<cpanel>_web`, `<cpanel>_admin`, `<cpanel>_store`), each added to the database with ALL
   PRIVILEGES (tables are created on first use). Their URLs go into `DATABASE_URL` of each app
   (`mysql://<user>:<password>@localhost:3306/<database>`). Keep the passwords in the password manager.
7. **Files** (nothing to set up): uploads and copied files live in the MySQL `files` collection
   (`packages/db/docs/files.md`), so they are covered by the database backup. `FILE_STORAGE_DIR`
   is no longer read by web, admin or the ops scripts.
8. **Cron Jobs**: add the `expire` job (once a day) and the `jobs` job (every minute) next to the others (`apps/admin/docs/cron.md`),
   and the nightly backup lines from [disaster-recovery.md](disaster-recovery.md).
9. **Sign in with Google**: Google Cloud Console → APIs & Services → OAuth consent screen
   (External, app name, support e-mail, the main domain as authorized domain), then Credentials →
   Create OAuth client ID → Web application → Authorized JavaScript origins: the `WEB_URL` of
   every environment. The client id goes into `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (web app screen and
   GitHub Variable).

## Every release

Merge to `prod` (PR from `staging`, as above).

All four apps deploy by themselves: watch **Actions → Deploy cPanel**. To redeploy without a new
commit, use **Run workflow** on `prod`. Never edit files in `~/apps`: the next deploy overwrites them.

Behind Passenger, `request.url` is the internal address (`http://localhost:<port>`), so the
origin check in `packages/security/src/request-guard.ts` compares the `Origin` header with the
`Host`/`X-Forwarded-Host` header instead. A 403 on `/api/session` after sign-in means that check failed.

## Rollback

- **Code**: revert the change on `dev`, promote it to `prod` through the usual PRs; the workflow
  redeploys all four apps. For an emergency, **Run workflow** on an older `prod` commit redeploys them.
- **Data**: changes are expand/contract — add new fields/collections first, ship code that handles
  both shapes, remove the old shape in a later release. Never ship a destructive data change in
  the same deploy as the code that needs it. Take a backup/PITR note before every migration.

## Scheduled jobs (cPanel Cron Jobs)

Read-time rules come first (offer expiry, scheduled news visibility, overdue deadlines need no
schedule). Work that must happen without a visitor (reminders, retries, newsletter sends) is a job
in admin at `GET /cron/<job>`, called by **cPanel → Cron Jobs**, one line per job:

```bash
curl -fsS --max-time 50 -H "Authorization: Bearer $(cat ~/.config/ppidk/cron-secret)" https://admin.<domain>/cron/<job> >/dev/null
```

- The secret file holds `CRON_SECRET`; create it once with `mkdir -p ~/.config/ppidk`, write the
  value, then `chmod 600 ~/.config/ppidk/cron-secret`. Never put the secret in the repository or in
  the crontab line itself.
- Each job is idempotent, handles one bounded batch per call (target < 30 s) and returns a JSON
  summary; the next call continues. The job list and their crontab lines are in
  `apps/admin/docs/cron.md` (call `noop` once after set-up to check the secret and the route).
- The shortest interval the hosting plan allows is in [Limits](#limits).

## Logs

Apps write structured JSON lines (`@website/observability`) to stdout/stderr. Passenger stores them
in `stderr.log` in each app root (cPanel → File Manager, or `tail -f` in Terminal). There is no log
drain and no database log viewer yet (DEC-9). Never log secrets or personal data; the logger
redacts known keys.

## Monitoring

web and admin answer `GET /health`, the gateway `GET /health` and `GET /v1/health`, all with
`{"status":"ok"}` and no database call. Uptime checks for all four hosts are listed in
`infrastructure/monitoring/checks.example.json`.

## Limits

Filled in by the owner from the DomaiNesia plan (step 0.3). Steps that stream big files, render
big PDFs or send in batches must stay inside them.

| Limit                                 | Value                                                                |
| ------------------------------------- | -------------------------------------------------------------------- |
| Memory per account / per process      | 3 GB per account (Hosting 3.0 Monster, 2026-10-31)                   |
| CPU                                   | 100% (one core)                                                      |
| Entry processes (concurrent requests) | 20                                                                   |
| Number of processes                   | 200                                                                  |
| Maximum request time                  | _tbd_                                                                |
| Shortest cron interval                | _tbd_                                                                |
| Node.js versions offered (`/opt/alt`) | `alt-nodejs22` and `alt-nodejs24` (2026-11-28)                       |
| glibc version (`ldd --version`)       | 2.28 (too old to build Next.js here; builds run in GitHub Actions)   |
| Passenger processes per app           | _tbd_                                                                |
| MySQL                                 | 8.0.46; databases 7.94 GB of the 12 GB disk; I/O 150 MB/s, 6000 IOPS |

## Maintenance mode

Set `MAINTENANCE_MODE=true` on the **web** app and restart it (cPanel variables are read at start)
before a deployment that changes data or a database copy: every page answers `503` with
`Retry-After: 3600` and a static bilingual page that touches no database; `/health`, `/verify/*`,
`/files/*`, `/api/session/*` and the verification host keep working so printed QR codes and
images do not break, and uptime checks still get `200` on `/health`. Admin is not affected. Remove
the variable and restart to go back.

## Migrations

Collections are MySQL tables with a JSON `data` column, created on first use from
`packages/db/src/sql/collections.ts`, so a new collection needs no migration. Data changes use
versioned scripts in `infrastructure/scripts/` (`--dry-run` first) plus a `schemaVersion` field and
tolerant readers. Take a `mysqldump` before every data change.

## Feature flags

Start with a server-side flags module/config document. Adopt a flag service only when
percentage rollouts are needed.

## Secrets

- Runtime values live in each app's **Setup Node.js App** screen; `NEXT_PUBLIC_*` values (public,
  baked into browser bundles) are GitHub Actions **Variables**. Everything secret is also kept in
  the password manager.
- Each app uses its own MySQL user (`DATABASE_URL`). `SESSION_SECRET` is shared by web, admin and
  store. Rotate passwords and keys on schedule and when anyone leaves (rotating `SESSION_SECRET`
  signs everybody out).
- Every new variable: schema fragment (`packages/config/src/env/schemas.ts`) + `.env.example`
  placeholder + a row in [environment.md](environment.md).

## Environment set-up (owner checklist)

One-time console work. Delete each item here when it is done; never write secret values in this
file (they live in the cPanel app screens and the password manager).

- [ ] DomaiNesia: fill in the remaining [Limits](#limits) rows (maximum request time, shortest cron
      interval, Passenger processes per app).
- [ ] After the first deploy that ships image uploads, `node -e "require('sharp')"` in the admin app
      root (if it fails, install the WebAssembly build of sharp: `packages/db/docs/files.md` → Configuration).
- [ ] Cron: create `~/.config/ppidk/cron-secret`, add the `expire` and `jobs` lines next to the others
      (One-time setup step 11) and call `noop` once to check it.
- [ ] Nightly `mysqldump` (uploaded files included) and a weekly off-server copy
      ([disaster-recovery.md](disaster-recovery.md)).
- [ ] E-mail: create a Google Workspace App Password and set `MAIL_USERNAME`, `MAIL_PASSWORD` and
      `EMAIL_FROM_TRANSACTIONAL` on the gateway; check that the host allows outbound port 587; issue
      an `email.send` API key on the admin API keys page and set `GATEWAY_URL` and `GATEWAY_API_KEY`
      on web AND admin (sign-up verification and password-reset e-mails need them) (sign-up verification and password-reset e-mails
      need them).
- [ ] Decide whether to run a `staging.*` set of apps (DEC-17).
- [ ] First superadmin granted on the live database (`infrastructure/scripts/grant-superadmin.mjs`, see
      `packages/auth/docs/authentication.md` → Account lifecycle).
- [ ] People and the organisation imported from PPIDK once (block J): freeze the PPIDK people
      screens, export the tables as TSV, set "Roles from appointments" (Role Manager → Edit Role), then
      `infrastructure/scripts/import-ppidk-people.mjs --dir <folder>` (dry run, read
      `import-report.json`, then `--apply`; see `packages/domain/docs/members.md` → Import from
      PPIDK). Spot-check 10 people; re-grant the manual roles the report lists.
- [ ] Forms and recruitment imported from PPIDK after the people import: freeze those PPIDK
      screens, export the tables as TSV, run
      `infrastructure/scripts/import-ppidk-recruitment.mjs --dir <folder> --files <storage>`
      (dry run, read `import-recruitment-report.json`, then `--apply`; see
      `packages/domain/docs/recruitment.md` → Import from PPIDK).
- [ ] Letters, certificates and the agenda book imported from PPIDK after the people import:
      freeze the PPIDK letter screens, export the tables as TSV, download the archived PDFs from
      R2, run `infrastructure/scripts/import-ppidk-documents.mjs --dir <folder> --files <pdfs>`
      (dry run, read `import-documents-report.json`, then `--apply`; see
      `packages/domain/docs/documents.md` → Import from PPIDK). Open a few PPIDK codes on the
      verification host before switching it over.
- [ ] OKR, work programmes, LPJ and finance imported from PPIDK after the people import: freeze
      the PPIDK proker and finance screens, export the tables as TSV, download the finance PDFs
      from R2, run
      `infrastructure/scripts/import-ppidk-programs.mjs --dir <folder> --files <pdfs>` (dry
      run, read `import-programs-report.json`, then `--apply`; see
      `packages/domain/docs/programs.md` and `finance.md` → Import from PPIDK). Compare the period
      report card and the cash balance with PPIDK before switching it off.
- [ ] Before the first letter is issued: add `verif.ppiasiania.id` as an extra domain of the web
      app (cPanel → Domains + AutoSSL, DNS record), set `VERIFICATION_HOST` to it on web AND admin.
- [ ] Universities imported once the PPI chapters are active
      (`infrastructure/scripts/import-ror-universities.mjs`, dry run first; see
      `packages/domain/docs/members.md` → Universities). Run again when chapters are added.
