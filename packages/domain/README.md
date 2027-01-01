# @website/domain

Business rules and data shapes, free of any framework.

## Responsibilities

- One module per area: `content`, `events`, `organizations`, `members`, `newsletter`, `forms`, `recruitment`, `documents`, `programs`, `finance`, `meetings`, `zoom`, `tasks`, `inventory`, `opportunities`, `gallery`, `links`, `messaging`, `ai`, `vitals`, `store`, `shared`
- Pure rules (e.g. `isPubliclyVisible`, `isRegistrationOpen`, `orderTotal`)
- Validation schemas (Zod) and repository _ports_ (interfaces) implemented in `@website/db`

## Structure

| Import                          | Contains                                                     |
| ------------------------------- | ------------------------------------------------------------ |
| `@website/domain/content`       | Content items, scheduled publishing rule                     |
| `@website/domain/events`        | Events, registrations, capacity rule                         |
| `@website/domain/organizations` | Countries, chapters                                          |
| `@website/domain/members`       | Member profile schema, field classification, audit redaction |
| `@website/domain/newsletter`    | Subscribers, double opt-in rule                              |
| `@website/domain/forms`         | Versioned form questions, answer schema built per version    |
| `@website/domain/recruitment`   | Oprec: application statuses, seats, choices, next action     |
| `@website/domain/documents`     | Letters: number patterns, desks, verification codes          |
| `@website/domain/programs`      | OKR, work programmes, LPJ, period report card                |
| `@website/domain/finance`       | Finance requests: categories, desks, required documents      |
| `@website/domain/meetings`      | Meetings, attendance, minutes                                |
| `@website/domain/zoom`          | Zoom bookings, sessions, recordings                          |
| `@website/domain/tasks`         | My Tasks read model (no collection of its own)               |
| `@website/domain/inventory`     | Items, loans, offers                                         |
| `@website/domain/opportunities` | Jobs, internships, volunteer work, scholarships              |
| `@website/domain/gallery`       | Photo albums                                                 |
| `@website/domain/links`         | Short links, `Shortener` port                                |
| `@website/domain/messaging`     | Message channels, message statuses                           |
| `@website/domain/ai`            | AI features, models, usage                                   |
| `@website/domain/vitals`        | Page speed measurements                                      |
| `@website/domain/store`         | Orders, payment provider port (re-exports shared Money)      |
| `@website/domain/shared`        | Entity metadata, clock, time zones, file checks, Money       |

## Rules

- No React, Next.js, Hono, MySQL, browser or Node APIs (lint + TypeScript enforced). Only `zod` and `@website/security/validation` (sanitization).
- `store` imports no other module (only the shared kernel, e.g. Money, DEC-8), so it can be extracted later.
- Time is injected (`now: Date`), never read implicitly.

## Commands

```bash
pnpm --filter @website/domain lint
pnpm --filter @website/domain typecheck
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
