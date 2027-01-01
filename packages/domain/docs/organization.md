# Organisation: chapters (PPI Negara), the map, board periods and structure

## What it does

Staff keep the list of member councils (PPI Negara) on the admin **Organizations → PPI** tab:
name, country, time zone, logo, scenery image, public contact person, website, e-mail, Instagram,
Facebook, X, YouTube, LinkedIn and up to 2 other links, and the marker position on the map. The national board also notes, for the admin list
only, the chapter's member count, up to 5 conditions (e.g. "Belum ada pengurus inti yang
tercatat") and a risk rating ("At risk of a vacuum" chip) and the PPI's **events feed** (see
below). Chapters are deleted softly, one at a
time or in bulk ("Select all N ppis"). The website
shows the active chapters on `/map` (Asia–Oceania dot map, one marker per chapter; a click shows
its card) and lists the same chapters with their count on About.

**Events feed** (DEC-34): a PPI's own events reach the public `/events` page through an daily
import, not a live fetch. On the PPI form, full PPI-list editors (not a chapter's contact editors:
the server fetches the address) set **Events feed** and **Feed type**:

- _Calendar feed (.ics)_: the public iCal address of the PPI's Google Calendar, Outlook or similar
  (Google: calendar settings → "Public address in iCal format"). Read with `ical.js`: repeating
  events are expanded (at most 60 per series) with their moved occurrences; a time whose zone the
  feed does not define, a floating time and an all-day date are read in the TZID's IANA zone, else
  in the PPI's time zone; the category becomes the event type when it is one of ours; cancelled and
  untitled events are skipped; the link is the event's URL, else the PPI's website.
- _PPI Tiongkok events page_: `https://www.ppitiongkok.com/events`, which has no feed; the `events`
  list its Next.js page embeds is read. A redesign there shows up as a failed sync. Ask PPIT for an
  .ics feed and switch the type when they have one.

The address must be public https on the default port with a host name (no IP address, user info or
local name; `isFetchableFeedUrl`). The admin cron job `event-feeds` (daily,
`apps/admin/docs/cron.md`) reads every active PPI that has a feed, in parallel: no redirects, 10 s
timeout, 3 MB cap, events from a year ago to a year ahead, at most 300 per PPI. It stores one
`eventFeeds/{chapterId}` row per PPI: the events, the last successful sync and the last error. A
failing feed keeps its last good events and records why; clearing the feed, deactivating or
deleting the PPI removes its events at the next run. The PPI form shows the last run under the
field ("12 events, synced …" or "Failed …: HTTP 503"). Code: `apps/admin/src/server/event-feeds.ts`,
`packages/db/src/sql/event-feeds.ts`; tests: `tests/unit/event-feeds.test.ts`,
`tests/integration/event-feeds.test.ts`.

Board periods (kepengurusan, feature A1) are kept on the **Organizations → Period** tab. The form
has the period (its years, e.g. 2026-2027), the cabinet, the core group's name (`coreLabel`,
default "Bapelha Inti") and the two desk titles (see "Seat and desk names" below); the start and end dates come from
the years (1 January of the first, 31 December of the last). Vision, mission and the LPJ deadline
are still stored (from the import; new periods get empty notes and 30 days). A new period is a
draft; **Set as Active** makes it the active period and archives the one that was active;
**Delete Period** deletes any period but the active one. **Manage Structure** opens the period's
units (`/organizations/periods/[id]`, feature A5) as a tree: each unit is indented under the unit it
**reports to**, with its type and how many people it has. **Add New Unit**
and Edit open the unit page (`…/units/new`, `…/units/[unitId]`): type and **Reports to** (first row), code and the name (second row; the name only for a directorate or bureau, a core unit is named by its type)
(any other unit of the period except itself and the units below it, or none for a top unit; changing it
Moves the unit with everything below it, and the About chart follows), the core members
and the divisions with their members (name, role, photo; drag the handle to reorder). Every member can be linked to an **account** by e-mail (`lookupUnitAccountAction`, `UnitMember.userId`): the name and the **PPI Country** (the account's chapter) then come from the account (the editor has no PPI Country field; the public unit page shows the account's), and the server re-reads both from the account on every save (a vanished account refuses the save); a member without an account keeps a typed name and no country; name, role, photo and PPI Country are public on the About unit pages. A team member's role is a dropdown: Kepala, Wakil Kepala, Sekretaris or Bendahara, and in a division also Staff; the server refuses any other role, and Kepala is the head (`normalizeOrgUnit`). Core Members and Divisions show only for a Directorate or a Bureau. A core unit (Sekjen, Wakil, Sekretaris Eksekutif, Wakil, Bendahara, Wakil) is one photo and one name; the server enforces it (`OrgUnitInputSchema` refuses a second person or any division; `normalizeOrgUnit` names the unit by its type and gives the person the type as role, as head).
These members are display data for the cabinet page only — not accounts and not RBAC roles.

## Where it lives

- Rules and form schema: `packages/domain/src/organizations/index.ts` (`Chapter`,
  `ChapterInputSchema`, `CHAPTER_RISKS`, `mapPosition`, `toPublicChapter`)
- Database: `packages/db/src/sql/chapters.ts` (`chapters/{id}`, slug index
  `chapterSlugs/{slug}`, built on `slugged.ts`; `createSqlChapterReader` for the web)
- Admin: `apps/admin/src/server/chapters.ts`, `src/components/chapter-form.tsx`, the PPI tab in
  `src/components/organizations-page.tsx`, rows in `chapters-model.ts`
- Web: `apps/web/src/server/chapters.ts`, `src/app/map/…`, About `src/app/about/page.tsx`, map
  `CountryMap` from `@website/ui` (`packages/ui/src/map-countries.ts`)
- Seat and desk names (step 10.1): see the section below; `deskTitle` is in the same domain file.
- Periods: `Period`, `PeriodFormSchema`, `periodDatesFromName`, `canChangePeriod`,
  `canActivatePeriod`, `canDeletePeriod` in the same domain file; database `packages/db/src/sql/periods.ts`
  (`periods/{id}`, `settings/activePeriod`); admin `apps/admin/src/server/periods.ts`, the Period
  tab in `organizations-page.tsx`, rows in `periods-model.ts`
- Structure: `OrgUnit`, `OrgUnitInputSchema`, `UnitMemberSchema`, `UnitDivisionSchema`,
  `unitPeopleCount`, `placeOrgUnit`, `assertNoCycle`, `movedPath`, `orgUnitPath`, `inTreeOrder` (siblings by type rank, then sort, then name) in
  the same domain file; database
  `packages/db/src/sql/org-units.ts` (`orgUnits/{id}`, code index
  `orgUnitCodes/{periodId}_{code}`); admin `apps/admin/src/server/org-units.ts`,
  `src/app/(panel)/organizations/periods/[id]/page.tsx`, `src/components/org-structure-page.tsx`,
  the unit page `periods/[id]/units/{new,[unitId]}/page.tsx` + `src/components/org-unit-editor.tsx`,
  rows in `org-units-model.ts`
- Tests: `tests/unit/chapters.test.ts`, `tests/integration/chapters.test.ts`,
  `tests/integration/periods.test.ts`, `tests/integration/org-units.test.ts` (reverts through
  `tests/support/revert.ts`)

## Rules and assumptions

- Every stored field is public (the home globe cards use the scenery image and the Facebook, X, YouTube and LinkedIn links) except `memberCount`, `conditions` and `risk` (admin only;
  `toPublicChapter` does not copy them). The contact person is entered with the contact details
  the chapter agreed to publish only; nothing private is kept on a chapter. Chapters saved before
  these fields existed read as 0 / none / "none".
- Country: 2-letter ISO code (upper-cased); time zone: IANA name; links http(s) (Facebook, X, YouTube, LinkedIn, other
  links); at most 2 other links. Chapters saved before the Facebook/X/YouTube/LinkedIn and scenery fields read as none.
- Public chapter profile (the chapter card on `/map`, user): `description` (long text),
  `role` (the contact person's role, e.g. "Ketua", shown with the name) and `phone` are chapter
  fields like the rest — the page reads only the chapter document, nothing is hardcoded.
- One reader list (`listActive`) drives the map, the About list, the count and the `/map`
  country table, so they never disagree; inactive chapters are hidden everywhere
  (`PublicChapter` carries `active`).
- The map pin is the chapter's country: the national board clicks the country on the map in the
  chapter form (shared `CountryMap` from `@website/ui`), which sets `countryCode` (user). There is
  no map number, region field or latitude/longitude any more (user); old rows that still carry
  them are ignored. The `/map` group is automatic: `chapterRegion(countryCode)` returns oceania,
  southeastAsia, eastAsia, southAsia or middleAsia (UN subregions; Iran under South Asia) and
  `others` for any other country, and `toPublicChapter` puts it in `region`. Change a country's
  group in `REGION_COUNTRIES` (code), not in the data.
- Permission `organizations.edit` (global) to add, edit and delete;
  `organizations.read` to see the page. A chapter admin (`organizations.edit` for one chapter)
  edits only that chapter's contact person, public contact, website, e-mail, Instagram, Facebook, X,
  YouTube, LinkedIn and links; name, country (the map pin), time zone, logo, scenery image, URL, member count, conditions and risk stay with
  the national board (refused on the server, disabled in the form). Audit module `organizations`,
  resource `chapter`; revertible for 14 days except edits that changed the URL.
- Delete (chapters, periods, units) is soft: `deletedAt` is set, the item leaves the admin lists
  and the website at once, and reverting the DELETE entry in the Audit Log within 14 days brings
  it back. URL slugs and unit codes stay reserved meanwhile.
- The gateway JSON (`/v1/chapters`, the "KSK API" in the flowchart) is not built until the owner
  confirms who uses it.
- The events list will get its country filter from these chapters once events carry a chapter.
- Periods: draft → active → archived. Exactly one period is active: activation is one
  transaction that reads `settings/activePeriod`, archives that period, activates the draft and
  points `settings/activePeriod` to it (concurrent activations are serialized by it). Only a
  draft can be activated; archived periods are read-only; the active period cannot be deleted,
  and a deleted period cannot be activated or edited.
- When the years in the name change, the dates follow them; when only the cabinet changes, the
  stored dates are kept (e.g. imported dates such as 2026-11-01).
- Role assignments with a `periodId` count only while that period is active
  (`packages/permissions/docs/authorization.md`), so activating a period switches the board's
  period-bound roles at once.
- Permission `periods.edit` to add, edit, activate and delete (admin page `periods`, shown as the
  Period tab of Organizations); `periods.read` to see the tab. Audit module `periods`, resource
  `period`; only DELETE entries are revertible (a revert of an edit could bring back a second
  active period).
- Units belong to one period (PPIDK: the structure is rebuilt per period) and store `parentId`
  and `path` (ancestor ids, root first). "Every unit below X" is one
  `where("path", "array-contains", X)` query. A resource in a unit passes
  `orgUnitPath(unit)` (ancestors + itself) as `ResourceContext.orgUnitPath`, so a role scoped to
  a unit covers the unit and everything below it.
- Save never changes where a unit sits; **Move** does, in one transaction that rewrites the
  `path` of the whole subtree (at most 400 units; a period has a few dozen). A move into the
  unit itself or below it is refused. Each write reads the period and the parent in the same
  transaction: the parent must be a live unit of the same period, and an archived period's
  structure is read-only.
- The code is upper-cased and unique per period. New units from the unit page sit at the top
  level; units imported under a parent keep their place (Move has no button in the redesign).
- A unit keeps at most 50 core members and 30 divisions of at most 50 members each, in display
  order. Photos use the public upload preset `cabinet` (`structure.edit`).
- A unit is deleted only when no live unit sits below it and nobody holds an active appointment
  in it (those would keep roles scoped to a deleted unit); an archived period's units are
  read-only.
- Appointments (B7, account-based roles) are managed on the unit's **Officers** tab (step 10.2,
  below); the unit members of the editor stay display data only.
- Permission `structure.edit` to add, edit and delete (admin page `structure`);
  `structure.read` to see the list. Audit module `structure`, resource `orgUnit`; only DELETE
  entries are revertible (a revert of an edit would not rewrite the paths below the unit).

### Officers: seats inside a unit (step 10.2, DEC-20)

- Seats: `head`, `deputy_head`, `secretary`, `treasurer`, `member` (labels Kepala, Wakil Kepala,
  Sekretaris, Bendahara, Anggota). `seatLabel(seat, unit)` gives "Kepala Bidang Desain" and never
  repeats the unit type; in a core unit the unit name is the label. `seatsFor(unit)`: a core unit
  has exactly one seat (`head`), any other unit all five. One active head per unit, checked in the
  appoint transaction (so ratification obeys it too).
- Officers tab (`/organizations/periods/[id]/units/[unitId]/officers`, `appointments.read` to see,
  `appointments.edit` to Appoint / End, read-only in an archived period): account, seat, since.
  Appoint and End keep every rule of step 3.7 (one transaction, `canAppointInto`, second
  sign-in method, not yourself, sessions ended, audited).
- Role map per unit: `orgUnits.roleMap` = `{ seat: { roleId, scope: "global" | "unit" } }`, edited
  on the tab with `roles.edit` (existing custom roles only). `derivedAssignments` reads it before
  `settings/appointmentRoles`; the officer role is always given. Saving it does not rewrite
  existing assignments; it applies to the next appointment. A plain unit save keeps the map.
- `activeSeats(uid)` (block N): `[{ orgUnitId, orgUnitPath, unitType, seat }]` for the active
  period; ended, other-period and unit-less seats drop out. The pure rule is `activeSeats` in the
  domain; the store method of the same name reads the appointments and units. Used by the
  forms "officers only" check (step 10.3) and by bound desks.
- Desk bound to a unit (the step 10.1 field `period.desks.<desk>.orgUnitId`): signing the top
  desk or the signer desk of a letter whose type has a top desk also needs an active seat in that
  unit. Empty means the permission alone. A letter type without a top desk signs with the unit's
  own signer and is never bound.

### Seat and desk names (step 10.1)

The statutes renamed the top seats; people and powers did not move, only names did.

- Core unit types are `sekretaris_jenderal`, `wakil_sekretaris_jenderal`, `sekretaris_eksekutif`,
  `wakil_sekretaris_eksekutif`, `bendahara` (label "Bendahara Eksekutif") and `wakil_bendahara`.
  The old ids `koordinator`, `wakil_koordinator`, `sekjen`, `wasekjen` are removed, not swapped: a
  stored unit with an old id fails the schema instead of silently changing meaning, and the PPIDK
  import reports a unit of an unknown type and leaves it out (never turned into `staf`). Role ids in `SUGGESTED_APPOINTMENT_ROLES` are data and
  kept (`coordinator`, `secretary_general`).
- **Owner task**: run `infrastructure/scripts/rename-core-unit-types.mjs` once (needs
  `DATABASE_URL`; dry run by default, `--apply` writes). It renames the stored unit types and the
  keys of `settings/appointmentRoles` (`map.core`). Until it has run, a unit saved under an old
  type cannot be edited, and appointing the head of a core unit reads no role for it.
- A period has `coreLabel` (default "Bapelha Inti") and `desks`: `coordinator` (default title
  "Sekretaris Jenderal") and `signer` (default "Sekretaris Eksekutif"), each `{ title, orgUnitId }`.
  An empty title means the default. `deskTitle(period, desk)` is the one function every label
  reads (letters page, letter PDF, finance page, LPJ sheet). `orgUnitId` is stored and imported
  (`periods.core_label`, `coordinator_title`, `signer_title`, `coordinator_org_unit_id`,
  `signer_org_unit_id`) but not yet used: binding a desk to a unit comes with step 10.2.
- Code names (`coordinator`, `secretary` desks, `requiresCoordinator`, permission ids) did not
  change; only labels did. Permission ids: `letters.sign` = signer desk, `letters.sign_coordinator`
  = top desk, `finance.authorize` = top desk, `recruitment.confirm` = approve placements.

### Chapter officers, quarterly reports and risk signal (H1-H3)

- Code: `packages/domain/src/organizations/chapter-records.ts` (quarter maths, signal, officer
  warning), `packages/db/src/sql/chapter-records.ts`, `apps/admin/src/server/chapter-records.ts`,
  page `/organizations/chapters/[id]` (linked from the chapter name on the PPI list). Tests:
  `tests/unit/chapter-records.test.ts`, `tests/integration/chapter-records.test.ts`.
- Officers (`chapterOfficers/{chapterId}`): free text name and position, optional term end. A
  warning shows from 60 days before the end; an empty end date reads "unknown", never "expired".
- Report (`chapterReports/{chapterId}_{yyyy}Q{n}`): active members, activities, obstacles. The
  chapter admin (`organizations.edit` for that chapter) submits for its own chapter; a global
  holder (secretariat) may submit on its behalf and the report is marked
  `filledByCentre` (decided from the submitter's scope at submit time). Submitting again for the
  same quarter replaces it; reports are never deleted; a quarter that has not started is refused.
- Signal (computed on read, shown next to the board's own `risk` note): only finished quarters
  from 2026Q3 count. Missed in a row up to the last finished quarter: 0 = Active, 1 = Needs
  checking, 2+ = At risk of vacancy, with the quarters as the reason. Inactive chapters are not
  rated.

## Organisation documents (statutes, guidelines)

Admin: Organizations > **Documents** tab (`organizations.edit`, global). A row has a type
(statutes / guideline / other), a title, a version label, a date and EITHER a PDF OR an https link,
and is Public or Private. The PDF goes through `POST /api/org-documents` (PDF magic bytes, at most
10 MB) into the public file store under `documents/`; the save action accepts only such a path.
A new version of the same title is a new row; nothing ever deletes a file, so older versions
stay downloadable. Public page `/documents` (footer link) groups by type, shows the newest version
of each title and folds the older ones (`groupOrgDocuments`). Code: `packages/domain/src/organizations/documents.ts`,
`packages/db/src/sql/org-documents.ts` (`orgDocuments`), `apps/admin/src/server/org-documents.ts`.
Tests: `tests/unit/org-documents.test.ts`, `tests/integration/org-documents.test.ts`.

## Unit documents (admin Documents page)

Working files per unit (`unitDocuments`, private files under `unit-documents/{periodId}/`).
Everything goes through one rule, `unitDocumentRights`: a holder of an active seat in the unit
reads and writes that unit's folder; any other officer of the active period reads; the
period-level folder, every folder and other periods need `documents.edit` (global). The period is
read on the server (`activePeriod`), never from the request, so a forged period is ignored. The
page is in the menu for every seat holder and for `documents.read`. Files: up to 10 MB; PDF, Word,
Excel, PowerPoint or images, the extension must match the real bytes; a per-unit cap
(`settings/documents.unitCapMb`, default 200 MB). Open = the 15-minute signed link. Delete is soft;
`expire` removes the file and the row after 30 days. The next board reads last period's folders
through `documents.edit`. Code: `packages/domain/src/organizations/unit-documents.ts`,
`packages/db/src/sql/unit-documents.ts`, `apps/admin/src/server/unit-documents.ts`. Tests:
`tests/unit/unit-documents.test.ts`, `tests/integration/unit-documents.test.ts`.

## Sponsors directory (admin Sponsors page)

`sponsors` rows (name, tier platinum/gold/silver/partner, logo, https link, order inside the tier,
published) belong to the board period that was active when the sponsor was added; an edit keeps
that period. The public pages show the sponsors of the active period only, so activating a new
period empties the home strip until the new board adds its own (there is no copy feature). Writes
need `sponsors.edit` (logos: upload preset `sponsor`); delete is soft; the audit entries are not revertible. `reachRows` lists the
past, uncancelled events of the period with their `finalAttendance` (else the number checked in) for the sponsorship page. Code:
`packages/domain/src/organizations/sponsors.ts`, `packages/db/src/sql/sponsors.ts`,
`apps/admin/src/server/sponsors.ts`. Tests: `tests/unit/sponsors.test.ts`,
`tests/integration/sponsors.test.ts`.

## Configuration

None for logo and member-photo uploads: they are stored in MySQL (`packages/db/docs/files.md`).
