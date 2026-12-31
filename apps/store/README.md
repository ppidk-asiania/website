# store

Online store: products, categories, cart, checkout and orders.

**Status: skeleton.** Only a placeholder home page, the shared session and the request guard exist;
the responsibilities below are planned, not built.

## Responsibilities (planned)

- Product catalog and categories
- Cart and hosted checkout (card data never touches our servers)
- Orders and the customer's own order history
- Payment-provider webhooks

## Structure

| Path                           | Purpose                                                                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                     | Pages (App Router); `icon.png` is the browser tab icon, the same file as web's and admin's.                                                                                                  |
| `src/proxy.ts`                 | Runs before every request: origin check, per-IP rate limit, private caching, and sends signed-out visitors of `/account` and `/checkout` to the web sign-in (`src/server/request-guard.ts`). |
| `src/app/api/session/route.ts` | Sign-out (sign-in happens on web) — clears the shared session cookie (`src/server/session.ts`).                                                                                              |
| `src/server/`                  | Server-only code: env, session, request guard, tracing.                                                                                                                                      |
| `.env.example`                 | Variables this app needs.                                                                                                                                                                    |

## Rules

- Domain `store.ppiasiania.id`, local port **3002**.
- Depends only on `@website/domain/store` (extraction boundary — enforced by lint).
- Money is always integer minor units; the payment provider is the source of truth for payments.

## Commands

```bash
pnpm --filter store dev      # http://localhost:3002
pnpm --filter store build
pnpm --filter store lint
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
