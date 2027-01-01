# API keys

## What it does

Staff issue and revoke the keys that partner systems use for the public API on the gateway
(`api.` subdomain, `/v1`). A key is shown once when it is created; only an HMAC of its secret is
stored. The gateway reads the same `apiKeys` collection, so a revoked key fails on its next request.

## Where it lives

- Page: `src/app/(panel)/api-keys/` (side panel → Administration → API keys),
  `src/components/api-keys-page.tsx`.
- Actions: `src/server/api-keys.ts` (`createApiKeyActions`); store `createSqlApiKeyStore` in
  `@website/db/sql`; key format and verification in `@website/apikeys`.
- Gateway: `apps/gateway/src/deps.ts` (MySQL adapters), `src/middleware/api-key.ts`.
- Tests: `tests/integration/api-keys.test.ts`, `tests/integration/gateway-sql.test.ts`.

## How to use it

New key → client name (who uses it), scopes, optional expiry date (00:00 UTC) and optional
requests per minute (empty = `GATEWAY_RATE_LIMIT_PER_MINUTE`). Copy the key from the dialog and
send it over a private channel; it cannot be shown again. The partner calls
`GET /v1/events` with `Authorization: Bearer pk_live_…`.

## Rules and assumptions

- Read the page with `apikeys.read`; create and revoke with `apikeys.edit` and a sign-in in the
  last 15 minutes. Both are audited (never the secret or its hash), not revertible.
- Revoking cannot be undone; issue a new key instead. Keys are never deleted.
- `live` keys are issued and accepted only when `APP_ENV=production`, `test` keys elsewhere
  (`keyEnvironmentFor` in `@website/apikeys`).
- Scopes: `events.read` (public events API) and `email.send` (the key web and admin use to send e-mail through the gateway, [email relay](../../gateway/docs/email-relay.md)). The gateway never exposes member data.
- Not built: last-used time per key (it would cost a write on every request).

## Configuration

`API_KEY_PEPPER` (≥ 32 characters), the **same** value on admin and gateway. Without it the page
lists keys but cannot issue them. Changing it invalidates every issued key.
