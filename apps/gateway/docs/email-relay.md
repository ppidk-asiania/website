# E-mail relay

## What it does

The gateway holds the SMTP account (Google Workspace) and sends e-mail for web and admin, so the
third-party mail service and its password live in one app (DEC-35). Web and admin keep their own
message log, idempotency keys, retries and the Email page; only the last step, "hand this message to
the mail server", is an HTTP call.

## Where it lives

- Contract: `packages/contracts/src/email` (`SendEmailRequestSchema`).
- Route: `apps/gateway/src/routes/email.ts` (`POST /v1/email`, scope `email.send`).
- SMTP sender: `createSmtpSender` in `packages/email/src/index.ts` (nodemailer, 10 s timeout).
  Built in `apps/gateway/src/deps.ts` only when `MAIL_USERNAME`, `MAIL_PASSWORD` and
  `EMAIL_FROM_TRANSACTIONAL` are set.
- Client: `createGatewaySender` in the same package, used by `apps/admin/src/server/wiring.ts` and
  `apps/web/src/server/messaging.ts` (15 s timeout).
- Tests: `tests/integration/gateway.test.ts`, `tests/unit/email-gateway-sender.test.ts`,
  `tests/unit/email-smtp.test.ts`, `tests/integration/gateway-sql.test.ts`.

## How to use it

Issue a key with the `email.send` scope on the admin API keys page and put it in web and admin as
`GATEWAY_API_KEY`, with `GATEWAY_URL` (no trailing slash, e.g. `https://api.ppiasiania.id`).

```http
POST /v1/email
Authorization: Bearer pk_live_…
Idempotency-Key: <short key>
{ "to": "ana@example.org", "subject": "…", "text": "…", "html": "…" }
```

| Answer      | Meaning                                  | Sender result    |
| ----------- | ---------------------------------------- | ---------------- |
| 200         | `{ "id": "<message id>" }`               | ok               |
| 400/401/403 | bad body, missing key, key or scope      | `rejected`       |
| 422         | the mail server refused the message      | `rejected`       |
| 429         | key or IP rate limit                     | `provider_error` |
| 502/503     | mail server failed / SMTP not configured | `provider_error` |
| 504         | mail server did not answer in time       | `timeout`        |

## Rules

- The From address (and Reply-To) belong to the gateway; a `from` in the request is ignored.
- Nothing is stored and nothing about the message is logged (only the request id and error kind).
- `subject` is one line; `text` ≤ 20,000 and `html` ≤ 30,000 characters (the gateway body limit is 64 KB).
- The web/admin client sends the SHA-256 of its message key as `Idempotency-Key` (message keys may
  hold `@` and be long). The gateway requires the header but does not deduplicate: a retry after a
  timeout can send twice, so retries stay manual (the Email page).
- Rate limits: each key allows 60 requests a minute by default; raise it when issuing the key if a
  broadcast needs more. The per-IP limit also applies (web and admin share a host).
- Google Workspace limits daily sending and Gmail rewrites any From that is not the mailbox or a
  verified "Send as" alias. Do not use it for bulk newsletters.
- Check that the host allows outbound SMTP (port 587) before deploying.
