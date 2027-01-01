# Gallery albums

## What it does

Staff attach a photo album to a published event on the admin **Gallery** page: 1 to 10 featured
images, the total photo/video count and the link to the full external album (e.g. Google
Photos). Visitors see one card per published album on `/gallery`; the album page shows the
featured images and a **See all photos** button that opens the external album in a
new tab. An event page whose registration has closed links its album.

## Where it lives

- Rules and form schema: `packages/domain/src/gallery/index.ts` (`Album`, `AlbumInputSchema`,
  `ALBUM_MAX_IMAGES`, `canHaveAlbum`, `toPublicAlbum`)
- Database: `packages/db/src/sql/gallery.ts` (`galleries/{id}`, slug index
  `gallerySlugs/{slug}`, built on `slugged.ts`)
- Admin: `apps/admin/src/server/gallery.ts`, page `apps/admin/src/app/(panel)/gallery/`
  (`src/components/gallery-page.tsx`, rows in `gallery-model.ts`)
- Web: `apps/web/src/server/gallery.ts`, pages `apps/web/src/app/gallery/…`
- Tests: `tests/unit/gallery.test.ts`, `tests/integration/gallery-cms.test.ts`

## Rules and assumptions

- An album needs a published, live event and 1 to 10 images (upload preset `gallery`); the total
  count is required on save (whole number ≥ 0; albums saved before may still store null, then the
  site shows the number of featured images); the album link must be http(s).
- Title, type, date, place and description are read from the event each time the albums are loaded (`withCurrentEvents` in
  `packages/db/src/sql/gallery.ts`), so an edited event shows in its album within minutes. The copy saved with the album is
  used only when the event is no longer online (unpublished, scheduled or deleted).
- The URL slug is unique; empty = the event's URL. The public page is `/gallery/<slug>` (a slug
  instead of the id keeps links readable).
- Permission `gallery.edit` for every change, `gallery.read` to see the page.
- Every change is one transaction with a version check and an audit entry (module `gallery`,
  resource `album`). Delete is a soft delete; images stay in Storage until a later cleanup.
  Revertible for 14 days except edits that changed the URL.
- Admin list (the shared dark admin look, "Dark admin pages" in `apps/admin/src/app/globals.css`): Gallery (4 thumbnails + "N+", event title, event type), **Author** = the staff
  member of the album's newest change, read from the newest 500 `gallery` audit entries
  (`lastEditors` / `authorsById` in `apps/admin/src/components/authors.ts`) + names from
  `users/{uid}` in one batched read (`accounts.getMany`); "—" when no entry is in that window (or
  after a revert, which is logged under module `audit`).
- The site shows published albums only, cached for minutes (`cacheTag("gallery")`).

## Configuration

None for uploads: they are stored in MySQL (`packages/db/docs/files.md`).
