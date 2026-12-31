# @website/email

Sending email through a provider-neutral port.

## Responsibilities

- `EmailSender` port
- SMTP adapter (nodemailer, 10 s timeout; Google Workspace by default), used by the gateway
- Gateway adapter (plain `fetch`, 15 s timeout): web and admin send through `POST /v1/email` (DEC-35)
- In-memory adapter for development and tests

## Structure

| Export                            | Purpose                                               |
| --------------------------------- | ----------------------------------------------------- |
| `createSmtpSender()`              | SMTP sender (gateway only)                            |
| `createGatewaySender()`           | Sender for web and admin                              |
| `createMemorySender()`            | Records messages instead of sending                   |
| `emailChannel()`, `wahaChannel()` | E-mail and WhatsApp (WAHA) channels for the messenger |

## Rules

- No queue: callers record failures and staff retry manually.

## Commands

```bash
pnpm --filter @website/email lint
pnpm --filter @website/email typecheck
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
