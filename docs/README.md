# Documentation

## Where documentation lives

| Kind                  | Location                        | Example                            |
| --------------------- | ------------------------------- | ---------------------------------- |
| Project-wide guides   | `docs/` (this folder)           | Architecture, deployment, security |
| What a workspace owns | `<workspace>/README.md`         | `apps/admin/README.md`             |
| Feature documentation | `<workspace>/docs/<feature>.md` | `packages/domain/docs/members.md`  |

Put a feature doc in the workspace that **owns** the feature (where its main code lives).
If a feature spans several workspaces, document it in the one that owns the business rule
and link to it from the others.

## Project-wide guides

- [Architecture](architecture.md) — applications, packages and dependency rules
- [Development](development.md) — local setup and daily commands
- [Environments](environment.md) — development, staging, production
- [Deployment](deployment.md) — branches, CI/CD, rollback
- [Security](security.md) — controls and threat model
- [Shared features](shared-features.md) — what every app gets and where it lives
- [Disaster recovery](disaster-recovery.md) — backups and restore

## Feature docs index

| Feature                                                                | Doc                                                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Public site (frame, language ID/EN, Home, News, About, Terms, Privacy) | [apps/web/docs/public-site.md](../apps/web/docs/public-site.md)                             |
| News CMS (Article page, publish/schedule, rich text, preview)          | [packages/domain/docs/content.md](../packages/domain/docs/content.md)                       |
| Newsletter (double opt-in, campaigns)                                  | [packages/domain/docs/newsletter.md](../packages/domain/docs/newsletter.md)                 |
| Member profiles                                                        | [packages/domain/docs/members.md](../packages/domain/docs/members.md)                       |
| Forms (versioned questions, Forms page)                                | [packages/domain/docs/forms.md](../packages/domain/docs/forms.md)                           |
| Recruitment (Oprec set-up, applying, seats)                            | [packages/domain/docs/recruitment.md](../packages/domain/docs/recruitment.md)               |
| Documents (letter numbers, desks, verification, certificates)          | [packages/domain/docs/documents.md](../packages/domain/docs/documents.md)                   |
| Programmes (OKR, work programmes, LPJ, report card)                    | [packages/domain/docs/programs.md](../packages/domain/docs/programs.md)                     |
| Finance (money, requests and desks, cash book, cash report)            | [packages/domain/docs/finance.md](../packages/domain/docs/finance.md)                       |
| Meetings (attendance codes, reminders, minutes)                        | [packages/domain/docs/meetings.md](../packages/domain/docs/meetings.md)                     |
| Short links (goppi.id, s.id, silent and interactive modes)             | [packages/domain/docs/links.md](../packages/domain/docs/links.md)                           |
| Zoom (bookings, capacity, rooms, webhooks, recordings)                 | [packages/domain/docs/zoom.md](../packages/domain/docs/zoom.md)                             |
| Tasks and calendar (My Tasks, unit boards, .ics feed)                  | [packages/domain/docs/tasks.md](../packages/domain/docs/tasks.md)                           |
| Image uploads (5 MB, WebP, thumbnail, stored in MySQL)                 | [packages/db/docs/files.md](../packages/db/docs/files.md)                                   |
| Database                                                               | [packages/db/docs/database.md](../packages/db/docs/database.md)                             |
| Authentication (Google, email/password, passkeys, reset)               | [packages/auth/docs/authentication.md](../packages/auth/docs/authentication.md)             |
| Authorization                                                          | [packages/permissions/docs/authorization.md](../packages/permissions/docs/authorization.md) |
| Request security                                                       | [packages/security/docs/request-security.md](../packages/security/docs/request-security.md) |
| Audit logging                                                          | [packages/audit/docs/audit-logging.md](../packages/audit/docs/audit-logging.md)             |
| Messaging (message log, e-mail, Email page)                            | [apps/admin/docs/messaging.md](../apps/admin/docs/messaging.md)                             |
| Cron jobs (cPanel) and incoming webhooks                               | [apps/admin/docs/cron.md](../apps/admin/docs/cron.md)                                       |
| Admin side panel                                                       | [apps/admin/docs/side-panel.md](../apps/admin/docs/side-panel.md)                           |
| Admin page pattern (list, add/edit form, confirm, labels)              | [apps/admin/docs/admin-shell.md](../apps/admin/docs/admin-shell.md)                         |
| Role Manager: people, invites, roles (staff second sign-in method)     | [apps/admin/docs/users-and-roles.md](../apps/admin/docs/users-and-roles.md)                 |
| API keys for the gateway: issue, revoke (admin page)                   | [apps/admin/docs/api-keys.md](../apps/admin/docs/api-keys.md)                               |
| E-mail relay: SMTP held by the gateway, `POST /v1/email`               | [apps/gateway/docs/email-relay.md](../apps/gateway/docs/email-relay.md)                     |
| Design tokens (colours, Poppins type scale, spacing)                   | [packages/ui/docs/design-tokens.md](../packages/ui/docs/design-tokens.md)                   |
| Error pages (403, 404, 410, 429, 500, 503, offline)                    | [packages/ui/docs/error-pages.md](../packages/ui/docs/error-pages.md)                       |

Add a row here when you add a feature doc.

## Feature doc template

Keep it short. Document what a future developer needs, not how you got there.

```markdown
# <Feature name>

## What it does

One paragraph, in plain words.

## Where it lives

- Code: `packages/.../src/...`
- Tests: `tests/unit/...`

## How to use it

Short example or the main entry points.

## Rules and assumptions

Permissions, validation, limits, data stored.

## Configuration

Environment variables or settings (or "None").
```
