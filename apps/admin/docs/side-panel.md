# Side panel

## What it does

The navigation column on every staff page: logo and organisation name, the page menu in groups
(Workspace, Content, Organization, Planning, Administration), and the signed-in staff member with
an account menu (Profile, Account, Log out). Only the page menu scrolls (its scrollbar sits on the
panel's right edge); the logo and the account stay in place. A click on a group's label collapses or
opens that group (native `<details>`, open on load). Pages are 8 px apart, groups 12 px. On screens narrower than 1024 px it becomes a
drawer opened from a top bar, closed by the backdrop, Escape, or following a link.

## Where it lives

- Layout: `apps/admin/src/app/(panel)/layout.tsx` (all staff pages sit in the `(panel)` route group)
- Component: `apps/admin/src/components/admin-sidebar.tsx`; styles: `.admin-*` classes in
  `apps/admin/src/app/globals.css` (values come from the shared tokens, see
  [design tokens](../../../packages/ui/docs/design-tokens.md))
- Page gate: `requireAdminViewer` in `apps/admin/src/server/context.ts`, messages in
  `apps/admin/src/components/access-message.tsx`
- Menu entries and permissions: `apps/admin/src/navigation.ts`
- Logo: `apps/admin/public/logo.webp` (shield and organisation name in one image, full width of
  the panel; the same file as `apps/web/public/logo.webp`), linking to the public website
  (`WEB_URL`; not a link when it is unset); also the optional QR-code centre logo in Tools
- Browser tab icon: `src/app/icon.png`, the same file as web's and store's (PPI Dunia shield, 512 × 512)
- Tests: `tests/unit/admin-navigation.test.ts`

## How to use it

Add a page to the menu by adding one entry to `ADMIN_NAVIGATION` (group, label, href, permission),
next to the other entries of its group (a test checks that each group's entries stay together). Put the
page under `src/app/(panel)/` so it gets the panel, and gate its content in the page itself:

```tsx
export const instant = false;

export default async function Page() {
  // signed out → web sign-in; signed in without a staff role → restricted (403) page
  const viewer = await requireAdminViewer("/events", "events.read");
  if (typeof viewer === "string") return <AccessMessage reason={viewer} />; // no page permission
  // … check can(viewer.principal, …) for the data, then render
}
```

## Rules and assumptions

- The server decides which entries appear (`navigationFor`, using `canInSomeScope`); only label and
  href reach the browser. Hiding a link is not security: every page and action still checks
  `can()` with the resource.
- The layout always renders the page segment (in the prerendered fallback and after the session is
  known), otherwise Next.js cannot validate instant navigation ("instant-unrendered-segment"). So
  the layout is not the gate: each page calls `requireAdminViewer`, which redirects signed-out
  visitors to `WEB_URL/login?next=ADMIN_URL/<path>`, shows the restricted (403) page
  (`forbidden()`, `src/app/forbidden.tsx`) to signed-in accounts without any staff role, and returns
  `"no-access"` for staff without the page's permission. Staff whose member profile is not
  complete are sent to `WEB_URL/account/profile?next=ADMIN_URL/<path>` first, and their actions
  are refused (`packages/domain/docs/members.md`). A unit test checks that every menu entry has a
  page calling `requireAdminViewer` with the same href and permission.
- The Audit Log tabs are built from this list (every page except Dashboard and Audit Log). Give an
  entry `also: [...]` when other audited modules belong under it (Organizations: periods, structure,
  appointments).
- The name comes from the sign-in provider (Google); otherwise the email is shown.
- Profile and Account open the public website (`WEB_URL/settings/profile`, `WEB_URL/settings/account`;
  same session cookie), so there is one profile and one account page. The web header has the
  same menu (`apps/web/docs/public-site.md`). Log out calls `DELETE /api/session`.
- E-mail lives in the MENU as **Email** (`/emails`, `messages.read`): see [messaging.md](messaging.md).
- Accessibility: skip link, `aria-current` on the active page, 44 px targets, visible focus,
  keyboard menu (arrows, Escape), reduced-motion respected.

## Configuration

`WEB_URL` and `ADMIN_URL` (for the sign-in redirect). Poppins is self-hosted at build time by
`next/font`. Change sizes such as `--sidebar-width` at the top of `globals.css`.
