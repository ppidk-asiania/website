# web

Public website of PPIDK Asia dan Oseania and the member self-service area.

## Responsibilities

- Landing pages, news, articles, events, gallery, organization and chapters
- Member sign-up/sign-in (Google, email/password, passkeys), password reset, own-profile management (same user pool as admin and store)
- Public forms (newsletter, event registration) protected by reCAPTCHA

## Structure

| Path                                                                                                           | Purpose                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                                                                                     | Pages (App Router). Partial Prerendering: public pages are prerendered, so they survive outages.                                                              |
| `src/proxy.ts`                                                                                                 | Runs before every request: origin check, per-IP rate limit, private caching, sign-in redirect without a session cookie (`src/server/request-guard.ts`).       |
| `src/app/api/session/route.ts`                                                                                 | Sign-in (Google ID token, e-mail + password, reset) and sign-out → HttpOnly session cookie (`src/server/session.ts`).                                         |
| `src/app/{page,about,terms,privacy}/`                                                                          | Home, About, Terms, Privacy in Indonesian/English ([docs/public-site.md](docs/public-site.md)). `map`: interactive chapter map.                               |
| `src/app/{news,events,gallery,opportunities,recruitment,universities,sponsorship,donate,inventory,documents}/` | Public content and services, managed in admin ([docs/public-site.md](docs/public-site.md)).                                                                   |
| `src/i18n/`, `src/components/site-frame.tsx`                                                                   | Dictionaries (ID/EN), `<Localized>`, header/footer (`site-nav.tsx`: current section), logo `public/logo.webp`.                                                |
| `src/components/site-skeleton.tsx`                                                                             | Skeleton placeholders for `<Suspense>` fallbacks of data lists (`CardsSkeleton`, `HomeCardsSkeleton`, `LinesSkeleton`); use one instead of `fallback={null}`. |
| `src/app/{login,signup,forgot-password,reset-password,verify-email,settings}/`                                 | Sign-in pages (one card, no header/footer), e-mail links, member profile and account (also opened from the admin account menu).                               |
| `src/app/health/route.ts`                                                                                      | `GET /health` → `{"status":"ok"}` for uptime checks (no database call).                                                                                       |
| `src/app/api/passkeys/[action]/route.ts`                                                                       | Passkey registration and sign-in endpoints (`src/server/passkeys.ts`).                                                                                        |
| `src/lib/auth-client.ts`                                                                                       | Browser sign-in flows (Google Identity Services button, e-mail + password, WebAuthn); ends in the session cookie.                                             |
| `src/server/`                                                                                                  | Server-only code (`import "server-only"`): env, database and auth access.                                                                                     |
| `.env.example`                                                                                                 | Variables this app needs.                                                                                                                                     |

## Rules

- Domain `ppiasiania.id`, local port **3000**.
- May read public content and the signed-in user's **own** profile only (`profile.*_own`).
- No admin tooling: may not import `@website/audit`, `@website/apikeys` or `@website/domain/store`.

## Commands

```bash
pnpm --filter web dev       # http://localhost:3000
pnpm --filter web build
pnpm --filter web lint
```

## Documentation

Feature docs for this workspace: [`docs/`](docs/README.md).
Project-wide guides: [../../docs/](../../docs/README.md).
