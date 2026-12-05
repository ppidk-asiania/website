# Shared features

What every user-facing app (`web`, `admin`, `store`) gets, and where the one implementation
lives. The gateway is an API: only the server-side rows apply to it (it may not import
`@website/auth`, `@website/ui`, `@website/permissions` or `@website/audit`).

**Rule:** before building something in one app, look here. If a second app needs it, it moves
into a package (or the app's own shared component) and this table gets a row; apps never keep
their own copy. Lint enforces the parts it can (below).

## Security

| Feature                                         | Where                                                                                   | web | admin | store | gateway |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- | --- | ----- | ----- | ------- |
| Request guard (origin check, per-IP rate limit) | `@website/security` `createRequestGuard`, wired in `src/server/request-guard.ts`        | ✓   | ✓     | ✓     | ✓       |
| Security headers (HSTS, nosniff, frames, …)     | `@website/config/next` `securityHeaders()` in `next.config.ts`; gateway `secureHeaders` | ✓   | ✓     | ✓     | ✓       |
| Signed-out visitor → web sign-in and back       | `@website/auth` `protectedPageRedirect`, each app's `signInRedirect` in `proxy.ts`      | ✓   | ✓     | ✓     | —       |
| Recent sign-in for sensitive changes            | `@website/auth` `isRecentSignIn`; admin `createGuardedAction({ recentSignIn })`         | ✓   | ✓     | —     | —       |
| Security event log                              | `@website/observability` `logSecurityEvent` (types in `SecurityEvent`)                  | ✓   | ✓     | —     | ✓       |
| Field errors from a schema                      | `@website/security/validation` `fieldErrors`                                            | ✓   | ✓     | —     | —       |
| Generic error bodies                            | `@website/security` `jsonError` / gateway `problem`                                     | ✓   | ✓     | —     | ✓       |

Sensitive in web (recent sign-in, 15 minutes, + security event): adding or removing a passkey,
changing the sign-in e-mail address (asking for the code; confirming it needs only a sign-in),
disconnecting Google, closing the account. The backup e-mail, WhatsApp number and signature image
need only a sign-in. Admin: actions defined with `recentSignIn: true` (accounts, roles and
appointments, API keys, audit revert; not recruitment ratification).

## UX

| Feature                                     | Where                                                                                                                                                                                                                | web | admin | store |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----- | ----- |
| Error pages (403/404/500/offline)           | `@website/ui` `ErrorPage`                                                                                                                                                                                            | ✓   | ✓     | ✓     |
| Scrollbars (thin, rounded, no track)        | `@website/ui` `styles.css` + `PageScrollbar` (page handle floats over the content) in each root layout; a dark surface sets `--scrollbar-thumb: var(--scrollbar-on-dark)`                                            | ✓   | ✓     | ✓     |
| Smooth wheel scrolling (GSAP)               | `@website/ui` `SmoothScroll` in each root layout (off with reduced motion and on touch)                                                                                                                              | ✓   | ✓     | ✓     |
| Top loading bar on navigation               | `@website/ui` `RouteProgress` in the root layout                                                                                                                                                                     | ✓   | ✓     | ✓     |
| Upload progress (%, bar, optional cancel)   | `@website/ui` `sendWithProgress` + `UploadBar`; web `useUpload`, admin `useImageUpload`                                                                                                                              | ✓   | ✓     | —     |
| Searchable dropdown (replaces `<select>`)   | `@website/ui` `Select` + `.ui-combo` in `styles.css` (web profile). Admin has its own `Select` markup and shares only `useDropdown` and the option helpers; move it onto `@website/ui` `Select` after a visual check | ✓   | ✓     | —     |
| Confirm before a step that cannot be undone | web `components/site-dialog.tsx` `ConfirmDialog`; admin `components/ui/confirm-dialog.tsx`                                                                                                                           | ✓   | ✓     | —     |
| "Sign in again" link on a stale session     | web: the form's `reauthenticate` text; admin: `ActionError` + `actionMessage`                                                                                                                                        | ✓   | ✓     | —     |

The two `ConfirmDialog`s stay separate on purpose: admin's is built on its themed `Modal` and
`Button`, web's on the native `<dialog>` with translated labels. Admin-only kit parts
(`DataTable`, `FieldError`, toast, rich text) stay in admin until another app needs
them ([admin-shell.md](../apps/admin/docs/admin-shell.md)).

## Enforced by tooling

- `eslint.config.mjs`: apps may not call `window.confirm` / `alert` / `prompt` or use
  `XMLHttpRequest` (use `ConfirmDialog` and `sendWithProgress`).
- `tests/security/app-guards.test.ts`: every app's request guard and sign-in redirect.
- `scripts/check-boundaries.mjs`: which package each app may import.

## Not built yet (common on large sites; decide before adding)

- E-mail to the person when a sign-in method or address changes ("A passkey was added to your
  account"). The security events above are the hook to send it from.
- A list of active sessions with "sign out this device" (today: sign out everywhere).
- Audit-log entries for self-service changes (`AuditActor` already has type `member`); today they
  are security events only.
- Store: account and checkout pages (the redirect, guard, headers and loading bar are ready).
