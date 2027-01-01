# Public site: frame, language (ID/EN), Home, News, About, Terms, Privacy

## What it does

Every public page has the same dark header and footer (Figma design). Header: logo (links home),
About Us, Events, Gallery, News, the Store link (only when `STORE_URL` is set) and a **More** dropdown (Map, Universities, Opportunities, Sponsors, Support Us, Inventory). With a mouse, More also opens on hover once the pointer has stopped on it (sampled every 50 ms, last 5 samples within 12 px of travel; `site-nav.tsx`) and closes 50 ms after the pointer leaves the button and panel; touch keeps tap. The panel is dark (black, `--color-on-panel` text), like the burger sheet. Until `site-nav.tsx` has measured the links on a page load (`data-unmeasured`), `globals.css` picks the row or the burger by screen size (58rem), so the header does not change shape in view. As soon as those do not fit next to the logo and account chip (measured, not a fixed breakpoint) they become one burger menu with every link, store first; the current section is bold (`aria-current="page"`). The header is sticky: it hides on scroll down and returns on scroll up (`header-scroll.tsx`); on wide screens, once the page is scrolled, it floats as a rounded, blurred bar (on phones the bar is translucent black without the blur, which would re-blur the moving page under it on every scroll frame), and the burger menu opens as a full-width sheet under it (page scroll locked while open); on Home and About it floats over the universe and is transparent until the page scrolls. Footer:
logo, address and social icons (new tab; PPIDK Asiania's own accounts, `PPIDK_SOCIALS` in `social-links.tsx`); Explore (Home … Map, Universities, Documents); Our
Community (the first five active chapters that have a website in the PPI Country database, linking to that website in a new tab; loaded at request time); Services (Store = `STORE_URL`, Sponsors, Donate,
Inventory, Opportunities); copyright year, Terms of Use, Privacy Policy. The four blocks sit in one row from 64rem; below that the logo block takes a full row and the three link lists sit two to a row. On phones (up to 48rem) the footer type is `--text-sm`, the same for links, headings and the bottom row. All labels come from the dictionaries, so they follow the page
language. The header's **ID / EN** switch (`language-switch.tsx`; beside the account on every screen size; next to the Get Started chip, screens up to 27rem wide show only the logo's shield) sets the `lang` cookie for a year, reloads the page and sets `<html lang>`. The pages without a header have it too: top right on the sign-in pages (`AuthCard`), and beside "Sign in" on the first step of Get Started. On the right the header streams a **Get Started** chip (links to `/login`) for
signed-out visitors, or the signed-in member's account menu (Dashboard — only for people who can open the admin app, linking to `ADMIN_URL` —
Profile, Account, Log out). The
sign-in, sign-up and password-reset pages are the exception: one centred column, no box (`AuthCard` in
`src/components/auth-form.tsx`: PPIDK logo linking home, an optional title (only the password reset
uses one), the pill buttons — passkey, Google, and "Continue with email", which reveals the email
form; the method this browser last signed in with gets a gold "Last used" badge, kept in
`localStorage` by `src/lib/remembered-account.ts` — then Privacy and Terms links) on a dark theme (brand tokens redefined on `.auth-page`); the home page's globe (see Globe stage) with flights from
Jakarta to every PPI country (`COUNTRIES` in `src/lib/ppi-countries.ts`) — on phones its top half sits on the logo, with the
buttons below; on wider screens it lies under the whole page, centred on the left half, with the sign-in box on the right — with no header or
footer — `globals.css` hides both when the page contains `.auth-page` (or `.story-page`). The sign-in pages are a black page with a black card with a white (`--color-brand-50`) border, and fields with an 8% white veil over black (`--color-surface` on `.auth-card`); the "Last used" badge sits on the button's top right corner; Get started keeps its dark red stage.
**Get started** (`/get-started`, noindex; the login page links to it): the profile as a storyboard of six steps
(You, PPI, Education, Abroad, Home, Emergency), then a Finish and a Join scene, before any account exists. Scenes: `src/app/get-started/story.tsx`
(state, the segmented progress bar with "Step N of 6 · about 60 seconds", Continue/Back, per-scene validity), `story-parts.tsx` (`Ask` = label + "?" tooltip + animated check, `Flag`, `Pick`, `Place`).
The PPI country has its own scene: a grid of cards with a round flag, one per chapter country (`Cards` with `grid`; the flags are the SVGs of `public/flags/`, from the MIT-licensed circle-flags, licence beside them: flag emoji show as letters on Windows).
The time zone is not asked: `src/lib/city-zone.ts` (`zoneOf`) takes it from the country and state of the address abroad (a country with one zone gives it; Australia and Malaysia follow the state; other multi-zone countries use their main zone; the zones per country come from
`src/lib/zone-countries.json`, a snapshot of `country-state-city`) and `story.tsx` saves it with the draft. The abroad country starts from the PPI country. Scenes have no illustration (the title is a visually hidden `h1`); every step also shows a visible title (`story-section`, `story.sections`: Personal details, Your PPI, Education, Overseas address, Address in Indonesia, Emergency contact), and
several answers are picture choices: gender and relationship as `Cards`, the degree as text-only `Cards` pills (`chips`; a chosen card or pill keeps its fill and shows a gold border and a small check in the corner); the abroad country on a `CountryMap`; the Indonesian
home on one real-boundary map of the country (`regency-map.tsx`; `src/lib/indonesia-islands.ts` maps each province to an island: tap an island and the map zooms to it, tap a province to zoom again, tap a regency or city; drag, wheel and pinch move and zoom it freely, and every choice (also from the dropdowns) glides the camera there; it is drawn with the country map's `.ui-map*` classes and the shared `useMapView` camera of `@website/ui`; every map of the story (the two country pickers and this one) wears the same frosted-land look, set once in `globals.css` under `.story .ui-map*` (province tones only on this map); the map is the primary way to choose, and an "Advanced: choose manually" `<details>` under it holds the Province and City dropdowns (kept in sync; the only way to pick the regencies the map does not draw); it writes the exact province/city names of `INDONESIA_PROVINCES`; data `src/lib/indonesia-regencies.json`, ~280 KB, lazy-loaded, built from the GADM-4 Indonesia cities geojson; 482 of 514 regencies are drawn, the newest ones stay dropdown-only; GADM licence: non-commercial use unless cleared with GADM); the date of birth is the native `<input type="date">` (typeable); the entry and graduation years are two `Pick` dropdowns side by side (`.story-pair`), 20 years each: the last 20 for entry, the next 20 for graduation; a graduation year before the entry year shows a warning under them. Slide animations use fill-mode `backwards` on purpose: a finished transform animation that is still
held makes the scene a containing block and drops `position: fixed` dropdown panels in the wrong place. Answers are autosaved in this browser (`localStorage`
key `ppidk.signup-draft`, `src/lib/signup-draft.ts`: 7 days, "Start over" clears it, nothing goes to the server). The stepper's brand fill is a `::after` layer over each segment's track: the current segment fills from the left going forward; going back, the segment just left (`data-leaving`) empties right to left first, then the previous one fills from the right (`data-dir` on `.story-progress`). Every block of a scene (the direct children of `.story-form` and the Finish title) slides in 180 ms after the one before, 35 ms apart (the scene itself does not animate, so nothing slides twice). Finish → sign-up happens on black: the Finish screen fades out and shrinks a little in its last 500 ms (`.story:has(.story-finish)`, timed to `FINISH_MS` = 2400 in `story.tsx`; keep the two in step), then the sign-up's globe fades in (1.2 s) and its card rises 300 ms later; reduced motion makes it a plain cut. The Finish and Join scenes sit in the vertical middle of the free height (`.story-stage[data-center]`). The last scene is the sign-in page itself: `story.tsx` renders `.auth-page` with `AuthArt` (the globe and its
sky) and the sign-in card (`.story-join` on an `.auth-card`, with the logo, and "Have an account? Sign in" under it as on
/signup), with no top bar or steps (`.story-page:has(> .auth-page)` drops the page padding); the Privacy
Policy tick (stored in the draft as `accepted`) sits under "Continue with email" (the `children` of `SignUpForm`), and the sign-up buttons stay locked (`locked`) until it is ticked. After a sign-in without a page to return to (`next`), `auth-form.tsx` opens `/settings/start`, which sends a person without a complete profile (new, or the Privacy Policy changed) to `/settings/profile` and everyone else to `/settings/account` (`src/server/after-sign-in.ts`); the link of the e-mail confirmation page goes there too. On the profile page `ProfileForm` loads the draft once (only when the member has no profile yet), saves it with the consent and
clears it. A member whose e-mail is not verified yet sees the verify step first; the draft waits. The country/province/city
actions are public for this (static data, no personal data). Visitors
read the site in English unless the `lang` cookie says `id` (kept for a year); `<html lang>` is `en` until the header's script sets the visitor's language. Home
keeps the purpose statement, the newsletter sign-up and the Google data notice (Google's OAuth
review fetches "/" as a guest) around the design sections; About, Terms and Privacy are
static pages. Home also lists the 6 latest news as a sideways row of tall photo cards on the dark universe (hidden while there is no news). Like Our Past Events its heading row has a "View News" button (to `/news`) beside the arrows, and its cards show the category tag, title, date and "Read more"; only the look differs (black band, tall cards).

**Our Past Events** (Home, `PastEvents` in `src/app/page.tsx`): a light band with a left-aligned heading, a
"View Events" button (to `/events`) and arrows on the right (on phones, here and in Latest News, the button sits under the
heading), and a row of wide photo cards (event banner,
type tag, title and date bottom-left, "Read more" bottom-right) that runs on to the screen edge to show there is
more. The arrows (`src/components/card-rail.tsx`) move it one card at a time (the cards are 63rem wide at
most, 85% of the row on small screens). The events are the published ones that have ended and were not
cancelled, newest first, at most 9 (`pastEvents` in `src/lib/event-query.ts`); the date is a range for
multi-day events ("Apr 20 - 27", Indonesian "20 - 27 Apr") and weekday + time for one-day ones (`formatEventCardDate` in
`src/lib/event-time.ts`). The whole card links to `/events/[slug]`. Only real events are shown: until one has
ended the row lists the coming ones (soonest first) under "Upcoming Events" (`homeEvents`), and with no
event at all the section is left out. Tests: `tests/unit/web-events.test.ts`.

**Buttons**: every button of the public site (`.ui-button`, settings, event page, hero, the Home row buttons and
arrows) shares one look, the "One button look" block at the end of `globals.css`: white with a black outline;
on hover or keyboard focus a black fill sweeps in from the top with a curved edge and the text turns white
(the card read-more buttons also react to hovering the card; `prefers-reduced-motion` switches the motion off).
Do not set `background`/`color` on a button class: pick a tone with `--btn-bg` (resting fill), `--btn-fg`
(resting text and hover fill) and `--btn-line` (outline), as `site-settings-button[data-tone]` does, and add a
new button class to the selector lists of that block. Filter pills, the account chip and menu items are not buttons
in this sense and keep their own style.

**PPI slider**: removed from Home. `src/components/ppi-slider.tsx` now only holds `SlideContent`, the info
card of the home globe's country steps (real chapter data). The home page (`main.universe--black`) sits on plain black.
`COUNTRIES` in `src/lib/ppi-countries.ts` now only feeds the sign-in page photos.

**News**: `/news` lists visible news as cards, newest first, filtered by the category pills
(Semua · Umum · Akademik · Komunitas · Pengumuman · Internasional, over the news `category`
field), search, tag and time (`?category=academic&tag=riset&q=riset&time=month&page=2`, 12 per
page); the card meta is "date · category". `/news/[slug]` is the article
page (user): the same black page and 74rem column as the list, a "← Back to Blog & Articles"
link, the headline, the card meta line, the banner, the body, and a "Recent News" row of the 3
newest other articles (3-up cards, the list's black-page card styles; no share links or tag
chips). Drafts, future and deleted articles are never shown; an unknown slug shows the 404 page (a soft 404: status 200 with `noindex`, because the
response is already streaming).
Old `/articles` links redirect to `/news`.

**Events**: an event with a registration form sends the register button to `/events/[slug]/register` (sign-in, the member's own data, attendance mode, the form's questions; `?practice=1` stores nothing); see `packages/domain/docs/events.md`; a paid event also shows its prices and asks for a ticket category; every registration has `/events/[slug]/ticket` (a QR code for the door once the registration may enter; for a paid event also how to pay, upload the proof and the payment state). `/events` lists published events as cards (newest first), filtered by type (one chip per
event type the admin can choose, `EVENT_TYPES`; the gallery uses the same chips), the national PPI
("PPI Negara": the active chapters, by the event's `chapterId`) and a date range
(`?category=webinar&ppi=<chapter id>&from=2026-01-01&to=2026-12-31`, 12 per page). `/events/[slug]` shows, next to the register button, the open forms the event links: volunteers and committee applications, the evaluation once it is past, the committee evaluation while its window is open (`/f/<token>`; N1.6, N1.7), banner, type, date and time on the event's clock
(and, in the browser, in the visitor's own zone), location, deadline, description, schedule,
speakers and sponsors (by order number). Registration (flowchart decision): before the deadline
an external registration link opens in a new tab; without one, a signed-in member registers here
(confirmed or waitlisted by capacity, one registration per member, reCAPTCHA v3 action
`event_register`, confirmation e-mail key `event:{id}:registered:{uid}`) and a guest is sent to
sign in first. After the deadline the page says registration is closed. `/settings/account` lists the
member's own submissions (see below). An event with a future publish time is hidden until then. A cancelled
event stays reachable and says so (with the reason). Once an event is past the register button gives way
to "This event has ended", with the final attendance, its note, the recap link and the album's first
photos when they are filled in (step N1.1).

**Events from national PPI websites**: `/events` lists the events the daily import stored for the
PPIs (admin cron job `event-feeds`, collection `eventFeeds`) together with our own, in one list
(`listedEvents` in `src/server/events.ts`, newest first, cached for minutes, tag `event-feeds`): the
same cards, type chips, search, PPI and date filters and pages. The page never contacts another
site. An imported event belongs to its PPI (`chapterId`), keeps its own time zone, has no image, and
its card links to its page on that site (or the PPI's website; no link when it has neither) instead of
`/events/[slug]`; its id and slug are `<chapter id>:<feed id>`, so they never clash with ours
(`toExternalEvent` in `src/server/external-events.ts`). How the import works:
`packages/domain/docs/organization.md` → Events feed. Home still shows our own
events only. Tests: `tests/unit/external-events.test.ts`.

**Gallery**: `/gallery` shows one card per published album (cover, event title, photo count),
filtered like `/events`: the event-type chips, the period, a search and "PPI Negara"
(`?ppi=<chapter id>`, the active chapters). The PPI is read from the album's event at request time
(`chapterOf` in `pageOfAlbums`), so an album follows its event when the admin changes the event's PPI;
an album whose event is not public matches no PPI;
`/gallery/[slug]` shows the first paragraph of the event's description, the featured images and **See all
photos** (external album, new tab, `rel="noopener noreferrer"`). Rules:
`packages/domain/docs/gallery.md`.

**Newsletter**: the field on Home subscribes with double opt-in; the
confirm and unsubscribe pages act only when their button is pressed. `/newsletter/[id]` is the
public archive of a sent campaign (admin "Copy Link"; not cached, so a deleted campaign is gone at
once). Campaign e-mails load `/newsletter/o?t=` (open pixel) and link through `/newsletter/c?t=`
(counts the click, then redirects to the signed address). Rules:
`packages/domain/docs/newsletter.md`.

**Public forms**: `/f/[token]` shows a published public form (surveys, sign-ups, suggestion box;
who answers is set per form: guests with name + e-mail, anonymous, any signed-in account, or
officers with an active seat; signed-in forms show the asked profile data, keep one editable
response per account and send the visitor to `/login` first). The token is random (never the form id); unknown, draft, deleted and
recruitment forms are a 404, and the page is `noindex`. Answers go through reCAPTCHA v3 (action
`form_submit`) and are validated on the server against the form's current version in one
transaction (`src/server/forms.ts`, wiring `src/server/forms-wiring.ts`, renderer
`src/components/form-fields.tsx`, answers `src/lib/form-answers.ts`). Rules:
`packages/domain/docs/forms.md`.

**Recruitment**: `/recruitment` lists published recruitments (cached, tag `recruitment`);
`/recruitment/[id]` shows the units and, for a signed-in member, the own application with ONE
next action; `/recruitment/[id]/apply` (session + complete profile) takes the choices, the
portfolio and the answers. Uploads: `POST /api/recruitment/[id]/portfolio` (PDF, 5 MB, private).
`/test/personality/[token]` is the personality test of a submitted applicant (signed 7-day link,
noindex; `src/server/personality.ts`).
Rules: `packages/domain/docs/recruitment.md`.

**Document verification**: `/verify` (type a code) and `/verify/[code]` (also the bare `/<CODE>`
on `VERIFICATION_HOST`) show whether a letter or a certificate sheet is ours, its details and,
for letters by their type's rule, the content and archived PDF (`/verify/[code]/pdf`). No sign-in, noindex, 20 requests/minute per IP.
Rules: `packages/domain/docs/documents.md` → Public verification.

**Letter archive**: `/letter-archive` lists issued letters of the types marked "public archive"
(number, date, subject, type, unit, link to the verification page; search, type chips, year, 20 per
page). A guest book (name, e-mail, institution, reCAPTCHA) opens it for one hour through a signed
cookie; guest rows are kept 12 months. Rules: `packages/domain/docs/documents.md` → Public letter archive.

**Certificate pickup**: `/certificates` — the e-mail given at registration finds that person's
sheets of issued certificate batches (exact match on a keyed hash, reCAPTCHA, the same 20/minute
limit) and gives 15-minute signed download links to the admin app, where sheets are rendered.
Needs SUBSCRIBER_HASH_SECRET, LINK_SIGNING_SECRET (both as in admin) and ADMIN_URL.
Rules: `packages/domain/docs/documents.md` → Certificates (D5) → Pickup.

**Settings** (`/settings/profile|account|certificates|signature`, `src/app/settings/settings-shell.tsx`): one page per tab,
tabs on the left. The old `/account`, `/account/profile` and `/account/signature` redirect there
(`next.config.ts`), so links in e-mails already sent keep working. Black page, light cards and
fields (`globals.css` "Settings"). Profile is always the editable form (dark cards: Profile Information, Education, Address abroad, Address in Indonesia, Emergency Contact, Time zone; one full-width **Save Changes**), with the student-proof upload (an admin-style drop zone: the file is sent on pick, the preview then replaces it with a round pencil button to swap it; the optional student card appears after the main file) and the graduation row as the last rows of the **Education** card once the profile is complete (not on a `?next=` return; the page passes them as `studyExtra`). Account:
Google, primary and backup e-mail, WhatsApp verification (card under the backup e-mail: add the number, a code arrives on WhatsApp), passkeys (add/rename/delete) and Danger Zone — see
`packages/auth/docs/authentication.md` "Own account settings". Certificates show "not switched on"
when `SUBSCRIBER_HASH_SECRET`/`LINK_SIGNING_SECRET`/`ADMIN_URL` are missing instead of failing.

**My submissions and my certificates** (`/settings/certificates`, N3.2): one function `submissionsOf(uid)`
(`apps/web/src/server/submissions.ts`) lists everything the signed-in account sent, newest first: event
registrations (with the ticket link), recruitment applications (status and next action), answers to
forms that need an account (committee applications and mentorship are such forms), opportunity
applications, loan requests and donations. It takes only the session's uid, and the application's staff
note never reaches the list. A module adds its rows with one reader (`packages/db/src/sql/submissions.ts`
for recruitment, forms, opportunities and donations; the event and loan stores for the rest). "My
certificates" lists the sheets whose e-mail hash equals the hash of the account's VERIFIED e-mail (the
pickup lookup without typing); a cancelled batch is listed as cancelled, without a link. Not listed:
offered items (they stay on `/inventory`), and the "send the missing document" hint of a recruitment
(open the application for it).

File uploads on the site (student proof, event and donation proofs, recruitment PDFs)
show "Uploading… n%" (`useUpload` in `src/lib/use-upload.ts` + `UploadBar` from `@website/ui`);
confirmations use `ConfirmDialog` (`src/components/site-dialog.tsx`), never `window.confirm`.
See [docs/shared-features.md](../../../docs/shared-features.md).

**Map**: `/map` has the black news page frame, the title "Map of PPI Associations in Asia and
Oceania" with the shared tagline, then a two-column block. Left: an
**interactive SVG map** (`CountryMap` from `@website/ui`, wrapped by `app/map/chapter-map.tsx`) of the countries of
UN Asia (without Western Asia) and Oceania only — one `<path>` per country, from
`packages/ui/src/map-countries.ts` (Natural Earth, public domain, Mercator: 1:50m simplified to
25% offline with mapshaper + d3-geo, countries under ~8,000 km² from the unsimplified
1:10m set so they stay recognisable when zoomed; an overseas territory sharing its
country's code, e.g. Australia's Christmas Island, is left out so the zoom box is the
mainland; regenerate the file the same way to change the region — neither tool is a
dependency). Drag (mouse or one finger) pans, wheel /
pinch / the + − buttons zoom (1× to 8×, or further while zoomed to a small country), ⟲ resets; the buttons, reset and a list choice glide to the new view (off with reduced motion). Hovering a country outlines it in brand-400 (user), and every country has an invisible 16 px hit area around it, small countries on top, so islands and tiny countries are easy to click (user); the pan/zoom maths is in
`packages/ui/src/map-view.ts`. Countries with an active chapter are dark (brand-950), the rest
lighter; the chosen country turns brand-600. Countries are focusable buttons
(Enter/Space chooses). There are no numbers on the map (user). Right: with nothing
chosen, the **region list** — groups OCEANIA · SOUTH EAST ASIA · EAST ASIA · SOUTH
ASIA · CENTRAL ASIA · Others (order in `lib/country-names.ts`, headings in
`map.regions`), one row per chapter with the country name (`Intl.DisplayNames`)
and its alias (names not starting with "PPI"), sorted by country name. Choosing
a country (map or list) swaps the list for an **information panel** in the same
place — and a list row also zooms
the map so the country fills 50% of the map's width or height (`fitView`). The panel shows the country name and, for every active chapter with that
`countryCode`, the chapter card (`app/map/chapter-details.tsx`, below);
a country without a chapter shows `map.noInfo` (user). "← Close" goes back to the
list. All data is the admin chapters list (active chapters only,
`src/server/chapters.ts`, cached for minutes under the tag "chapters"); the group
of a row is automatic from the chapter's country (`chapterRegion`,
`packages/domain/docs/organization.md`; unknown countries go under Others). Below 64rem the map column shrinks; below 56rem the boxes stack. The old
static images in `public/map/` (`asia-oseania-design.*`, `asia-oceania.svg`,
`side-list.svg`) were removed.

**Chapter card** (`app/map/chapter-details.tsx`, the map page's information
panel). The separate chapter page `/map/[slug]` was removed (user: "the ppi data should
be accessed from the cards on the map page"); `/map?country=JP` opens a country's card
directly (an unknown code shows the list), which is how `/universities` links to it. The rows are the **dashboard's flat
rows** (user: no field headers): the **chapter photo sized to the description's
width** (user: "Gambar di atas deskripsi diperkecil agar sesuai dengan Panjang
bagian deskripsi": `max-width: 100%` + `align-self: flex-start` — it reached
edge-to-edge of the panel before, per an earlier request the user then
reverted; the wide seed renders ≈240×135, the same width as the
description's longest line). The photo is the chapter's **own photo from the
database** — the admin form's logo upload (user: "masuk ke database aja …
semua foto dan deskripsi untuk 17 negara ada di dashboard"): the local seed's
17 rows carry the design's country photos as their `logo` field
(`/home/{mapNo}.png`, backfilled from the design folder by a one-off script,
editable in the admin PPI form like any other field). An earlier temporary
version picked numbered assets by file name (`1.png…17.png`); the user
reverted it — the page never branches on files, only on the chapter's data.
Then the
description paragraph plain, then the contact
lines — "Budi Setiawan", "Ketua PPI Selandia Baru" (`role` + chapter name,
**bold**, user: "dicetak tebal"), **"Email:"** / **"Phone:"** lines with the
values inline (like the chapter form shows them) — then, **right below the
phone** (user: "mepet dengan dibawah phone"), the chapter name as **plain text —
no website link** (user: "Link PPI Selandia Baru dihilangkan"; the admin
`website` field exists but is no longer linked here) and the
**social logo row**: the SAME five platform logos as
the footer and the PPi slider — LinkedIn, YouTube, Instagram, X, Facebook
(shared `SOCIAL_LINKS` Simple Icons) — **black** on the cream panel (user: "Logo
Social media sama seperti halaman dashboard: LinkedIn, Youtube, Instagram, X,
Facebook. Warnanya hitam"; 20 px, `fill: currentColor`, `aria-label` per
platform). Every chapter shows ALL FIVE logos, always (user: "Di saya logonya masih
instagram, youtube dan tiktok" — the chapter's own platform mix is no longer
the row; the row renders even with no social fields on the chapter — an
earlier `socials.length > 0` guard was removed); each logo links to the
chapter's OWN profile for that platform when
it has one (the `instagram` field or a matching `socials` row), otherwise to
the network home page, like the footer row. A `socials` link outside the five
platforms is not shown at all. All still from the chapter's own data, nothing
hardcoded. Fonts
are smaller still (user: "Ukuran font diperkecil" again — 16 px name
(`text-base`, **bold 700** — user asked to thicken it: "Teks New Zealand apa
bisa dipertebal lagi?", then enlarged it a little: "Text New Zealand
perbesar sedikit saja"), **10 px rows** (`text-3xs`, the smallest text token)) and the
rows are tight: the **contact lines are a single flush block — no air
between them** (user: "Jarak antar baris dikurangi"), and the LINE SPACING is
tight on the description and every contact row alike — `--leading-3xs` 1.35
(user asked whether the description's line spacing matched the "Ketua PPI
Selandia Baru" line's; they were equal, so both got tighter: "Kalau sudah
sama berarti kurang rapat"), while the air **above
the contact person** and **above the chapter name** is larger, ≈10 px with
the panel's 2 px gap (user: "Jarak antara Budi Setiawan dan atasnya
ditambah, serta PPI Selandia Baru dan atasnya ditambah"); the remaining
blocks keep the uniform **2 px** of the earlier rounds (user: "Kurangi
jarak antar paragraph", "dibuat mepet", "dibuat mepet lagi") — except a
little extra air between the logo photo and the description (6 px; user:
"jarak antara deskripsi dan gambar diatasnya tambahkan sedikit saja", then
"ditambah sedikit lagi", `.chapter__logo + .chapter__about`). All from the admin form ("isi dari container ini diambil dari
halaman dashboard", user); every field is optional: empty ones are
left out. The 17 seed chapters' `description` and `role` ("Ketua") were
backfilled into the database from the design ("dashboard") extract — the
Figma HOME-PUBLIC detail slides' editorial texts, one per country, by mapNo
(user: "kok data untuk negara lain belum muncul?" / "kan isi datanya udah ada
di dashboard"). The design's contact name/email/phone are REUSED PLACEHOLDERS
("Budi Setiawan" everywhere, "autralia@example.com", "+00 000 0000 000"), so
those fields were left out of the description backfill; then, per the user
("Kontak Ketua PPI Samakan dulu aja semuanya"), the NZ row's contact
(`Budi Setiawan` / `selandiabaru@example.com` / `+00 000 0000 000`) was
copied to all 17 rows for a uniform look — still placeholders, still editable
one by one in the admin form; social profile URLs likewise don't exist in the
design (icons only), so the row links to the network home pages until the
real profiles are entered.
The PRODUCTION chapters (cPanel) still need their `description` / `role` /
`phone` / website / socials backfilled (PROD BACKLOG).
**About AD/ART**: the last section of the dark story (same background as the sections above, fading into the black footer through `.site-about__story::after`) shows the newest
published AD/ART (`statutes`, `publicOrgDocuments`) under a centred heading (`about.statutesHeading` small top line + `about.statutesTitle` large bottom line, "Anggaran Dasar & / Rumah Tangga") in an iframe inside a window
(`.site-about__doc`: dark title bar with three dots and `<title>.pdf`, grey body, as wide as the home
events content: `--measure-page` less the side padding, wider than the text column) so it is read in place. Only an uploaded PDF
(`size` set) is framed; a link document or no document hides the section.
`DocumentScroll` (`scroll-motion.tsx`, GSAP; no tilt with reduced motion) tilts the window
back and keeps settling it flat until its title bar is 90% of the way up the screen. The heading is large (up to `--text-6xl`), the small top line is dimmed (`opacity: 0.6`), there is no background text, and the window (black title bar, rounded corners) is fully visible, with the background fading into the footer below it.

**About Us** (redesigned round 2026-12, user: "make it interactive with parallax effect, pinned section and
other scrolling effects", dark cinematic look chosen): one dark scroll story (`.site-about__story`, black/maroon,
light Poppins display type, gold accents) that fades into the cream page above the AD/ART section, which is
unchanged. Chapters, top to bottom: **hero** (full screen: only the bold h1 `about.title`, centred, over a huge outline "ASIANIA", a maroon glow and a grid floor,
"scroll to explore" cue `about.scrollCue`); **Profil** (no heading: the short `about.profilParagraphs` text set like VISI in Lora (user: "Change the font for the org prof section"), at its own larger size, pinned while its letters come out of a blur one after another; the Tally follows with no gap); **Tally** (`.site-about__tally`, pinned full screen: the number of active chapters, `activeChapters()`, counts up from 0 as the
visitor scrolls, as a very large bold outline in Lora (`--story-size-count`; user: "Change the big number to lora") centred on the screen (the section is exactly one screen tall), with `about.countriesHeading` (the h2) + `about.countriesRegion` centred under it, both in bold Lora (user: "all text below the number in lora and make it bold"), and the logos of `activeChapters()` (round white tiles; a chapter without a logo is skipped) alternately on the left and the right (`.site-about__wheel`, user: "Combine ppi logo and the number section …"); with reduced motion they stand still on two half wheels whose centres sit on the left and right edge of the screen; hidden when there are no chapters; the separate PPI Country section is gone); **Kolaborasi** (title and three cards); **VISI** (one
large statement, one span per word); **MISI** (two halves: on the left the heading `about.missionHeading`, "Mission" / "Misi", a small gold label, left-aligned (`.site-about__mission-title`, `--story-size-mission`), with a large, regular-weight white line under it (`about.missionIntro`, "Four commitments for this period."); that head block (`.site-about__mission-head`) is, from 64rem, sticky (22svh down, as tall as its text), so it stays at the top of the screen while the missions scroll past and lets go when the list ends: the last row has no bottom padding, so its last line meets the head's last line), on the right `.site-about__missions`, one row per A—K—S—I point, split at
the first colon into the initial, the slogan in `<strong>` (its first letter in gold, `.site-about__mission-letter`) and the text, rows far apart (`clamp(space-12, 10svh, 1.5 × space-16)` above and below each) and separated by a hairline; below 64rem the two halves are stacked); **Struktur** (`OrgChart`, `src/components/org-chart.tsx`: the units of the admin Structure of the active period as buttons: `server/org-chart.ts` → `createSqlOrgUnitReader().activeChart()`, public fields only (id, parent, name, type), live and active units, cached for minutes; the section is left out when there are none). The core units sit in fixed places by type (Sekjen + Wakil on top; Sekretaris Eksekutif, Wakil and the units under the Wakil on the left; Bendahara, Wakil and the units under the Wakil on the right; every `direktorat` in the bottom row); who reports to whom is the unit's `parentId`. A unit of another type, or under another unit, is not drawn. The name is the admin name (one language, not translated); `twoRows` breaks it at the space nearest the middle so every box shows exactly two rows (CSS `white-space: pre-line`; the detail card shows the name on one line); keep names short enough for a directorate box (about 25 characters per row at 1280 px). Each box is a link: the six core units open one page, `/about/structure/<year>/core` (picture, name, role and PPI Country of each), every other unit opens `/about/structure/<year>/<unit-name-slug>` (its team and divisions); both show only what the admin entered (name, role, photo, PPI Country), read by `createSqlOrgUnitReader` for the active period, no hero: back link (gold text with a left arrow, darker on hover and focus), and the period name at its right with a left and a right arrow that step to the older and the newer period (the address carries the period as its digits, e.g. `/about/structure/20262027/direktorat-media`; every non-draft period; another period shows the unit with the same name slug, or the empty message when it had none), centred title, the period and cabinet line (`Periode … | cabinet`), tabs when the unit has divisions (the unit's own team, then one tab per division, each prefixed Directorate, Bureau or Bidang; no divisions, no tabs; every panel is rendered once and `UnitTabs` (`src/components/unit-tabs.tsx`) only shows one, so a tab click does not ask the server again, and the address is kept as `?d=<n>` with `replaceState`), the people sit in a box at least two thirds of the screen tall (`.site-unit__box`; the page has no footer, `body:has(.site-unit)` hides it; `loading.tsx` shows the same box as a skeleton) so the footer does not jump, with "no members yet" centred in it when empty; the lead (Sekjen on the core page, Kepala in a team) large and gold on top, then round photos in a grid (`.site-unit__*`) ordered by role: Kepala, Wakil Kepala, Sekretaris, Bendahara, Staff (the core page keeps the board order); a division tab shows three rows: Kepala (large), the core members, then Staff; the role under a name is spelled out in English in both site languages (`roleTitle`, `divisionRoleTitle` in the domain): "Director of Komunikasi Digital", "Deputy Director of …", "Secretary of Directorate …", "Head of Bureau …", and in a division "Staff of Bidang Audit" (the stored role stays Kepala, Wakil Kepala, Sekretaris, Bendahara, Staff); the tab prefixes are Directorate, Bureau and Bidang in both languages. Hover or focus lights the unit's line of command (gold border, no glow) and shows who it reports to and how many units it oversees. From 80rem it is a tree
(Sekjen, Wakil, the executive secretary and treasurer arms, the five directorates below) with SVG connectors measured from the boxes; below that an indented stack. `aboutOrg` in
`scroll-motion.tsx` pins it where the whole chart fits the screen (80rem wide and up, section no taller than the window): the camera pulls back from the top while the lines are drawn level by level and the directorates fan out last;
smaller screens slide each unit in); Texts are the static dictionary ones (`about.*`, id + en). The old
banner (`/about/banner.svg`, deleted with the placeholders) is no longer referenced.
**About hero and the News look on the list pages**: Events, Gallery, News, Universities, Opportunities, Sponsors, Donate ("Support Us"), Inventory and Documents open with the same hero as About (`PageHero` in `components/page-hero.tsx`: the `.site-about__hero` markup and CSS, pinned title and pointer parallax via `PageHeroMotion`; the cue text is `about.scrollCue`). It holds the page's only h1 (the title the page had before), and the pages have no sub heading under it. The hero fades into the page's black with an eased, oklab gradient (`.site-about__story::after`: 16rem on these pages, 12rem on About, which fades into the black footer). On phones (up to 48rem) the hero is half a screen high, its fade 8rem, and it is not pinned (`pageHero` in `scroll-motion.tsx`), so the filters are close to the first screen; filter fields use 16px text there, because iPhones zoom in on smaller ones. Every one of these pages is a `ListPage` (`components/list-filters.tsx`: `main.site-lists.site-lists--news.site-lists--dark`, the hero and one inner column): black page, filter bar with no card (`.site-lists__bar`, one field per row up to 40rem wide: dropdowns and category chips sit directly on the black page; no divider line, "Category:" label or result count; it is a `next/form` and the chips are `next/link`, both with `scroll={false}`, so applying a filter swaps the list in place without a reload or a scroll jump), borderless cards (`.site-cards`). `.site-lists--dark` turns the shared colour tokens dark inside, so plain text, links, forms and tables need no extra style, and turns them light again inside the filter bar. Events, Gallery, News, Universities and Opportunities build their filters from the same file (`FilterBar`, `FilterChoice`, `FilterSearch`, `FilterInput`; Events and Gallery share `eventCategoryPills`; Events, Gallery and News list their results with `ListResults`), so a page only supplies its options and data, Opportunities, Inventory and Documents (`/documents`, title "Documents" / "Dokumen", one card per document series) list their items as cards; Sponsors and Donate keep their own structure (partner logos sit on white tiles). About keeps its own copy of the hero markup inside the story.

**Content area while a page loads**: the root layout wraps `{children}` in `<Suspense fallback={<main aria-busy="true" />}>`, so the shell always has a content area, and `body > main` has `min-height: calc(100dvh - var(--footer-height))` (`--footer-height` is measured by `FooterHeight`, in the footer), so the footer stays at the bottom of the screen instead of jumping up when the content streams in. Pages keep their own Suspense/skeletons for lists; Universities has its Suspense inside `main` (it used to wrap the whole page, so nothing showed until it loaded). **Universities** lists 25 universities per page (`lib/university-query.ts`, `SitePager`; a country that straddles a page break shows on both pages with its full count; filters keep their query in the page links).

**Member councils**: About and Profile list the active chapters with their count; the
interactive Asia–Oceania dot map (`ChapterMap`) still exists for them. Rules:
`packages/domain/docs/organization.md`.

## Where it lives

- Dictionaries: `src/i18n/dictionaries.ts` (`DICTIONARIES.id` / `.en`, `languageFrom`, `LEGAL_VERSION`).
- Rendering helper: `src/i18n/localized.tsx` (`<Localized render={(t, language) => …} />`).
- Frame: `src/components/site-frame.tsx` (header, footer, legal page; address and
  social profile URLs are constants at the top; the community list comes from `activeChapters()`), `site-nav.tsx` (header links, More dropdown, burger switch, current section).
  Logo: `public/logo.webp` (shield and name in one image; the admin app has the same file). Browser tab icon: `src/app/icon.png` (the PPI Dunia shield, 512 × 512, transparent; Next.js adds the `<link rel="icon">` itself); admin and store have a copy of the same file in their `src/app/`, change all three together.
- Header account (`src/components/site-account.tsx`): Get Started chip, or just the round photo/initials
  button and its menu (Profile, Account, Log out); streamed, never prerendered. While the session check
  streams in, the header shows the last signed-in account kept in this browser
  (`src/lib/remembered-account.ts`, `localStorage` key `site-account`: name, initials, photo URL);
  a signed-out answer from the server replaces it with the Get Started chip and forgets it.
- Pages: `src/app/{page,about,terms,privacy,news}/…`, styles `src/app/globals.css`.
- Events: cached reads and registration wiring `src/server/events.ts`, rules
  `src/server/registrations.ts`, captcha `src/server/captcha.ts`, e-mails
  `src/server/messaging.ts`, list query `src/lib/event-query.ts`, pages `src/app/events/…`.
- News: cached reads `src/server/news.ts` (`publicNews`, `publicNewsBySlug`), list query
  `src/lib/news-query.ts`, cards `src/components/news-cards.tsx`; rules in
  `packages/domain/docs/content.md`.
- Search engines: `/sitemap.xml` (`src/app/sitemap.ts`, list in `src/server/sitemap.ts`) holds the public pages and every
  published event, article, album and recruitment, built at request time from the cached reads with `WEB_URL` as the
  address; a new public page is added to `PAGES` there. Pages behind an account, a code or a token stay out. `/robots.txt`
  (`src/app/robots.ts`) allows everything and names the sitemap; on the live site Cloudflare adds its own rules for
  AI crawlers above it.
- Link previews (WhatsApp, LINE, Facebook, X): `shareCard` in `src/lib/share.ts`, set in the root layout: the event banner,
  article image or album cover, else `public/share.png` (1200 × 630, the logo on the site's dark red). A page that
  sets its own `openGraph` starts from `shareCard(image)`, because Next.js replaces the parent's as a whole.
- One `h1` per page: article, newsletter and opportunity bodies go through `articleHtml` (`packages/security/src/html.ts`),
  which moves their headings one level down when the body uses `h1`. The stored text does not change.
- Page views: `src/components/page-view-tracker.tsx` (in the root layout; calls the server action
  `src/app/page-view-action.ts` on every path change), `src/server/page-views.ts` (`pageViewHit`:
  path check, bot filter, device, external referrer host, visitor = HMAC of UTC day + IP + user
  agent with `LINK_SIGNING_SECRET`; the IP is never stored). A visitor counts one view per page
  per day (repeat loads are ignored), so views are unique daily visitors. Shown to superadmins on the admin Dashboard.
  Tests: `tests/integration/page-views.test.ts`.
- Tests: `tests/unit/web-news.test.ts`,
  `tests/unit/web-events.test.ts`, `tests/integration/web-registration.test.ts`,
  `tests/integration/event-registration.test.ts`, `tests/security/captcha.test.ts`,
  `tests/integration/news.test.ts` (public reader), `tests/security/sitemap.test.ts`, `tests/e2e/web.spec.ts`.

## How to use it

```tsx
export default function Page() {
  return <Localized render={(t) => <AppShell title={t.pages.news} />} />;
}
```

Add a text: add the key to `id` first (it defines the shape), then to `en` — TypeScript and the
completeness test fail until both exist.

## Rules and assumptions

- Partial Prerendering: the prerendered shell contains the Indonesian version (what crawlers and
  Google's OAuth review see); the cookie's language streams in at request time. Nothing personal
  is read in these components.
- `/` never redirects and always contains the purpose statement and the Google data notice.
- Content from the database (news, events) is shown in the language it was written in; its dates and times follow the page
  language (`locale` in the dictionaries, `src/lib/event-time.ts`).
- Names: public channels use `PUBLIC_NAME` (`@website/domain/shared`): "PPI Dunia Kawasan Asia dan Oseania", short "PPIDK Asiania". E-mails, WhatsApp bot, passkey and calendar feed use `PUBLIC_NAME.short`; letters, finance reports and PDF metadata keep the old name on purpose (official documents).
- Page title and description follow the visitor's language: `meta` in the dictionaries (one entry per page, the layout uses `meta.home`), read by `generateMetadata` through `pageMetadata("<page>")` (`i18n/localized.tsx`). Visitors and bots without the `lang` cookie get the default language (English). A new indexable page needs its own `meta` entry in both languages; private pages stay `noindex` (`unlistedMetadata` for those opened from a link or a code: attendance, certificates, letter archive, document verification).
- The sign-in pages (login, sign-up, forgot / reset password, confirm e-mail) are translated too: their words are `auth` in the dictionaries. Each page wraps `AuthCard` in `Localized` and passes `t.auth` as `text`; the client forms read it with `useAuthText()`. Errors are keys of `auth.errors` (`authErrorKey`, `schemaErrorKey` in `lib/auth-errors.ts`), never English sentences, and the tab titles come from `authMetadata()` (`noindex`). A new sign-in screen string goes into both languages of `auth`.
- `Localized` has no fallback copy: the HTML holds one copy of the header, footer and page text in the visitor's language (checked on a production build: 1 header, 1 footer, 1 h1). Pages that already run at request time (Home's slider and welcome) use `currentDictionary()` directly.
- `LEGAL_VERSION` is the "last updated" date of Terms and Privacy: change it with the text. Bumping it (= `PRIVACY_POLICY_VERSION`) makes every member agree again on the profile gate.

- Terms (21 sections) and Privacy (18 sections, UU PDP 27/2022, with its article numbers; sections 3-5 cover sign-in, donations and sponsorship) describe what the platform really does: when a feature adds a data flow, a cookie, a provider (e-mail, WhatsApp, Zoom, AI, Drive) or a retention period, update the matching section in both languages. Retention figures in Privacy (12 months guest book, 2 days visit hashes, 30 min WhatsApp link code) come from `packages/db/docs/database.md`.
- `<html lang>` stays `id` (the root layout is static).
- The social icons link to the networks' home pages until the organisation's profile URLs are put in
  `SOCIAL` (`site-frame.tsx`).
- The copyright year comes from a cached component (`"use cache"`, `cacheLife("days")`): the
  prerendered shell may not read the clock directly.
- Public reads are cached with a tag and `cacheLife("minutes")`. After an admin change the admin server
  calls `POST /api/revalidate` with the changed tags (`WEB_CACHE_TAGS`,
  `packages/security/src/web-refresh.ts`; signed with `SESSION_SECRET`, valid one minute), so the
  next visitor gets fresh data. If that call is lost (`web_refresh_failed` in the admin log), or
  another web process holds its own copy, old data is gone within 5 minutes (`cacheLife.minutes` in
  `next.config.ts`). A scheduled article shows up the same way, within 5 minutes. A page a visitor
  already has open changes when they reload it. A new cached read needs its tag in `WEB_CACHE_TAGS`
  and in the admin action that changes it (`refreshPages`).
- The news list (`cacheTag("news")`) holds the newest 300 visible articles.
- Events are cached the same way (`cacheTag("events")`); the register action reads the event
  uncached and checks the deadline inside the registration transaction (capacity counter
  `eventCounters/{eventId}`).
- Without `RECAPTCHA_SECRET_KEY`, development and test skip the captcha; staging and production
  refuse every registration (fail closed).
- Page views: only the path is kept (no query string, ≤ 200 safe characters); bots and requests
  without a user agent are skipped; a failed write logs `page_view_failed` and never affects the page.
  Any path a visitor sends is counted (the per-IP rate limit caps it).
- If the news read fails, Home logs `home_latest_news_failed` and leaves the section out; a failing
  events read logs `home_past_events_failed`, the same way.

## Organisation documents

`/documents` (footer link) lists the published organisation documents (statutes, guidelines, other)
as cards that show their type, newest version first with older versions folded; the data is cached for minutes
(`cacheTag("org-documents")`). Managed on the admin Organizations > Documents tab.

## Sponsors and sponsorship page

The Home logo strip is the published sponsors of the active period (`sponsors`, by tier, then
order), shown as an endless marquee on a black band just below the news row, under an "Our Partners" heading styled like the news one (`logo-marquee.tsx`, motion in
`src/lib/marquee.ts`): it drifts right by itself, scrolling down sends it right and scrolling up
left, faster the faster the page scrolls (still when reduced motion is on). The events row also has
a parallax (`EventsParallax` in `scroll-motion.tsx`): the heading, the cards and each photo move at
different speeds. Each photo (enlarged 1.2x inside its card, which clips it) also moves slower than its card when the row scrolls sideways: a CSS
scroll-driven animation (`event-wide-lag`, ±8%) on the card's own inline view timeline (`view-timeline: --event-card inline`; a plain `view()` on the photo would measure
against the card, whose `overflow: hidden` makes it a scroller). The event cards have no hover effect (the read-more button keeps the site-wide button hover); the news photos still zoom on hover. The strip renders nothing while there are no sponsors. `/sponsorship` (footer link) groups them by tier
and lists the period's past events with their final attendance ("-" until it is entered). Cached
for minutes (`cacheTag("sponsors")`); a read failure on Home is logged as `home_sponsors_failed`.
Managed on the admin Sponsors page. Code: `apps/web/src/server/sponsors.ts`. Below the logo row is empty space where the black band fades to transparent (`.home-partners::after`).

Above the partners (the logo strip), Home shows a band (no heading, as wide as the event cards): one white rounded card per published `statutes` document
(newest version, from `publicOrgDocuments`): a large file icon, the title with a short description and "PDF · size" (or "Link") below it, and a Download button (the same `.card-rail__all` button as the events row) that opens the file in a new tab. The card itself is not a link and has no hover effect; older versions fold into an "Earlier versions" list. Hidden while none is published; a read failure is logged as `home_statutes_failed`.

Above the statutes card, while at least one recruitment is open (`isRecruitmentOpen` over `publishedRecruitments`), Home shows the same white card with a badge icon, "Recruitment Is Open" (`home.recruitmentHeading`/`recruitmentText`) and a "Register Now" button to `/recruitment`, which goes straight to the only open recruitment or lists several. Two cards in a row share one gap (`.home-statutes + .home-statutes`). Hidden while none is open; a read failure is logged as `home_recruitment_failed`.

## Donate

`/donate` (footer link): a signed-in member sees the published donation channels with their
payment details (never cached, never shown to visitors), a form (channel, amount, message, "show my
name", proof file) that posts to `/api/donations` (query string plus the file as body, like the event
proof), and the donor gets a receipt e-mail. Everyone sees the Supporters wall (names or
"Anonymous", no amounts; cached for minutes, `cacheTag("supporters")`). Managed on the admin
Finance > Donations page. Code: `apps/web/src/server/donations.ts`, `donation-upload.ts`.

## Universities directory

`/universities` (footer link) lists the approved campuses (`universities`, status `approved`) of
every active chapter's country, one row per country with its number of campuses. A row opens its first 50 campuses, a link to
its card on the map (`/map?country=JP`) and "Show more" (50 more each time); several countries can be open. What is open is
in the URL (`?open=JP.100,AU`, `universitySections` in `src/lib/university-query.ts`), so the rows are plain links and no
list of thousands of names is sent to the browser. A country filter and a name/city search are GET parameters read on the
server too; they open every country that matches. Pending and
rejected proposals are never listed and no member counts are shown (small groups). Cached for
minutes (`cacheTag("universities")`). Code: `apps/web/src/server/universities-directory.ts`.

## Inventory

`/inventory` (footer link) lists the equipment the organisation lends: published items that are
not retired, each with "N available" (or "All out on loan"). Hidden, retired and deleted items are
never listed. Cached for minutes (`cacheTag("inventory")`). Below the list a request form: a signed-in member
posts JSON to `/api/inventory/loans` (complete profile needed); anyone else posts a multipart form
with the fields and a signed statement (PDF) to `/api/inventory/outsider` (never the query string: addresses
end up in server logs) with a reCAPTCHA token (action `loan_request`). A signed-in member also sees "Your requests" with Ask to return and
Cancel (`/api/inventory/loans/{id}?do=return|cancel`, only the member's own rows). A signed-in member
can also offer an item to give or lend (`POST /api/inventory/offers`, JSON, complete profile needed) and
sees the state of their offers below the form. Code: `apps/web/src/server/inventory.ts`,
`loan-requests.ts`, `contribution-offers.ts`.

## Opportunities

`/opportunities` (footer link) lists open and past-deadline postings (past ones greyed, without the apply
button) with filters by type and country, and the career guides (news category `career`) below.
`/opportunities/archive` lists closed postings. An external "Apply" goes through
`/opportunities/{id}/apply`: signed-in only, counts one click, then redirects to the posting's https
link (never shown in the page). A posting without a link shows an "Apply here" form for signed-in members
(cover letter + CV PDF, `POST /api/opportunities/{id}/applications`) and, once applied, the status; a guest
gets a sign-in link. A "Find a mentor" button links the account form chosen in the admin. Cached for minutes (`cacheTag("opportunities")`). Code:
`apps/web/src/server/opportunities.ts`, `apps/web/src/app/opportunities`.

## Configuration

`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, `RECAPTCHA_MIN_SCORE` (captcha);
`MESSAGING_MODE`, `MESSAGING_TEST_RECIPIENTS`, `GATEWAY_URL`, `GATEWAY_API_KEY`
(confirmation e-mails, same meaning as in admin).

## Scroll effects (GSAP ScrollTrigger)

`src/components/scroll-motion.tsx`, with GSAP in the page's own bundle (not fetched on demand) and set up in a layout effect, before the first paint after hydration (user: "Make sure the scroll effect is loaded first"); it then sets `data-motion="ready"` on `<html>`, and until then (with JavaScript on, `@media (scripting: enabled)`) the About chapters after the hero are hidden, for at most 4 s (a `step-end` CSS animation) in case the script fails. It runs on every device (user: "The scrolling animation should always
work whatever the devices are"). With `prefers-reduced-motion: reduce` it runs calmer (user's choice: "Run, but calmer
there"; `gsap.matchMedia` passes `calm` and follows the setting live): no blur (hero title and profile letters only
fade), no big zooms (the hero title and glow, the tally's 14x zero, the org chart's pull-back), no ripple on the mission
rows, no tilt on the AD/ART document, no pointer lean or pan
instead of flying at the camera. On phones (up to 48rem; `gsap.matchMedia` passes `phone`) every effect still plays, but
without filters, which are redrawn on every scroll frame and made the motion lag there: the hero title and the profile
letters do not blur (they still swell, rise and fade) and the mission rows slide in without the ripple; the tally's
orbiting logos are layers of their own (`will-change: transform`), so moving them repaints nothing. **About** (`AboutStory`, all set up in page order so each pin
measures the pins above it): the hero is pinned while the title swells and blurs away and the outline word
slides (on a fine pointer every `[data-depth]` layer also leans with the mouse); headings
(`.site-about__reveal`) rise in; the profile is pinned while its letters come out of a blur one after another (`blurLetters`: each letter from faded, 12 px blur and 10 px low to sharp, as in the "BlurReveal" component the user pasted; rebuilt with GSAP and played by the scroll instead of adding `motion`; `Letters` in `about/page.tsx` renders one span per letter inside an unbreakable span per word, hidden from screen readers, plus the whole text in `.story-sr`); VISI comes up the screen in two layers (the title starts a quarter of a screen higher and the text an eighth, both closing up as the section reaches the top, so they show early; off with reduced motion), then is pinned for 75% of a screen while its words light up one by one (`lightWords`; user: "make the vision appear faster"); the tally (`aboutTally`) is pinned as soon as it fills the screen (hidden until then, so no cut edge slides in), four screens of scroll: the number opens as a zero scaled 14x, so large it fills the screen, and shrinks to size; it counts up; then
the full count holds; from 0.3 of the first screen to the end of the third the logos travel one after another along a path (`is-orbiting`, `logoPath` in `scroll-motion.tsx`, positions set by `aboutTally`): on the left in from just off the top-left corner, down beside the number to the left point of an ellipse around the number (centred on the screen; the title is not shown yet), once round it (by the bottom, the right and the top) and on down and out past the bottom-left corner; on the right the same turned half round, in from the bottom-right corner to the ellipse's right point, once round and up and out past the top-right corner (user: "left logos start at left top and right start at right bot … circle the number and exit at the left bot, the same as the right one"). The ellipse is √2 times the half-size of the number's box (measured with the full count shown), so it clears the box's corners, but no larger than the screen. Once the logos have all gone (the fourth screen) the title rises in under the number (40 px, faded, over half a screen; fade only with reduced motion) and holds (user: "make the number section to the center, then the text below it will animate in using scroll after the logo is already out"). Spacing (user: "Make the logo dont colide and circle the number in better spacing", "there is like 2 missing logo make the space equal"): the loop has two places per logo of the larger side, half a gap apart; each side's logos are one gap apart and the right side runs half a gap behind (none when that side count is odd), so the two sides take alternate places, never meet, and once all are on the loop they are evenly spaced (with one more logo on the left, one place stays empty); logos shrink if the loop is too short for them. Logos waiting or done stay just off their corner;
Kolaborasi is a slider, after a reference video the user sent (`is-sliding` on `.site-about__kolaborasi`, `aboutKolaborasi`): pinned while each card holds still for
half a screen of scroll (`KOLABORASI_HOLD`, user: "add a delay to the scroll to give a snap effect"), then one screen brings the next card to the front: the row (`.site-about__kolaborasi-track`) glides one card along (`--kolaborasi-step`, 50vw, wide so the neighbours wait
faded out at the screen's edges, clear of the card in front; 90vw on phones, where they wait off screen), the card leaving fades to 25% and the one arriving lights up, and its photo crossfades in behind as it crosses the middle, settling from 110% to its size over the step, as in the
video (the first photo as the section scrolls in; no zoom with reduced motion; user: "add a background zoom in effect like in the videos") (`scrub: 1`; `snap`
settles on a card in the direction of the last scroll). The card in front starts at `--kolaborasi-at` (30vw; the gutter on phones); each card has no box and no title, just its
paragraph in Lora (`text-lg` in the slider, up to the card's usual 36rem wide; user: "make the card text width longer"). The section name (the h2) is a large italic Lora title (`clamp(text-3xl, 3.6vw, 3.5rem)`) that stays put just above the text of the card in front
(in the layout, `--kolaborasi-at` in from the left, `space-6` above the text; user: "move the title to above the card text"); it does not move or fade between cards
(user: "make the title doesnt animated when scroll between cards").
The photos are `public/about/kolaborasi-1.webp` … `-3.webp` (`KOLABORASI_PHOTOS` in `about/page.tsx`, one per card, in order: students working together,
hands meeting in a circle, the PPI Tiongkok 2026 congress group photo; at most 1920 px wide), full screen behind a warm dark tint that falls off to black at the
edges; the photo layer fades out at the top and bottom (an eased `mask-image`) into the story's own background (the section has none), so it joins the
sections before and after it with no edge; MISI is not pinned: each mission row slides in from the right (0.5 s), settling out of a ripple (an SVG displacement filter per row, on only while it moves), a beat (0.1 s) after its top reaches 60% down the screen, and slides back out when scrolled back above that line (`missionRows`), a little white space follows the section; the chart opens from a small window; the AD/ART window tilts flat
(`documentScroll`). Without JavaScript none of the classes are added and every chapter is plain content.
Transforms and opacity only; `ignoreMobileResize` keeps the phone address bar from re-measuring
the page.

## Universe theme (Home)

Home renders `src/components/universe.tsx` as the first child of `<main class="universe">`. About has no universe: it is a plain page (no star canvas, no dark theme).
It draws the sign-in page's night sky (`src/components/night-sky.tsx`: Bima Sakti past the PPIDK ASIANIA constellation, stars at
three depths) on a sticky `<canvas>` behind the content, turning with the home globe's camera (`satellite.view`, written by
`globe.tsx` every frame; the hero view before it reports), with the principal point at the middle of the screen and the
globe's `rise`. The constellation is placed in the top right of the overview, the step where the globe flies up to it (seeded
generator in `src/lib/universe.ts`). As the welcome (kata sambutan, `#sambutan`) scrolls past, the camera eases 10° west and 14° south, towards the
constellation, and flies in (zoom × 2.2), so the stars sweep by in perspective, near ones faster, and the constellation
drifts from the corner to the middle; it stays there for the rest of the page (motion allowed only; the card itself
does not move). Colours come from the brand tokens at run time, never hardcoded.
Elements with class `holo` are glass panels: the same component sets
`--holo-rx/--holo-ry/--holo-mx/--holo-my` on the one under the mouse (tilt and glare), and CSS
scroll-driven animations (`animation-timeline: view()`) let them rise in where supported. Inside `.universe` the shared tokens
are redefined for a dark background, as `.auth-page` does. The scroll motion (the sky's turn and fly-in, the panels
rising in) plays on every device; with `prefers-reduced-motion: reduce` the stars do not twinkle and nothing tilts. Pages mark each `holo` element
`suppressHydrationWarning`, because a panel streamed in late (Home's `Localized` ones) can already carry the tilt
variables from a mouse move made before it hydrated. The canvas stops while it
is off screen; glass blur is applied from 48rem up only.

## Globe stage (Home)

`src/components/globe.tsx` draws a dotted 3D globe of Asia-Oceania on a `<canvas class="globe">`
inside a framed stage, after the scroll-story sites it was modelled on (one 3D scene, very large
light type, a list that lights up as you scroll). Land dots come from the country outlines in
`@website/ui/map-countries` (loaded on demand, rasterised once into small masks, 160k points on the sphere (60k on phones, up to 48rem, where the globe is about 0.6× as wide: the same dot spacing, a third of the drawing per frame), about the same number over the ocean as before,
a black body with a lightly feathered edge and a soft two-layer white halo (4× and 2.5× the radius) around its rim, no other fill): Indonesia is
gold, PPI countries white, other land rose. Gold arcs fly from Jakarta to every country of the
active chapters: Home passes `activeChapters()` (the map page's list) to `<Globe codes>`, and
`flightFor` / `stepsFor` (`src/lib/globe.ts`) group them by
region, so a new PPI appears on the globe by itself. The mouse can drag the globe round; it eases back when let go.

- **Sign-in pages** (`AuthCard` in `components/auth-form.tsx`, `<Globe codes>` without `flight`): until the first click or
  tap the camera flies and zooms to one country after another every 5 s (the same close-up as Home's country step) and names
  it in gold-lit dots and a label; then a click or tap on a pin flies there, and one on empty sea back out to the overview.
  The mouse alone only names a pin, so it does not slide away from the pointer. Dragging (mouse or finger, `touch-action: none`)
  turns it and it stays turned until the next country. CSS sets the layout: `--globe-x: 0.25` on wide screens (the canvas
  covers the page, the globe keeps the left half's centre and size), `--globe-half: 1` on phones (only the top half shows;
  the chosen country turns to the middle of it, 30° above the centre, with no zoom). With reduced motion there is no tour and
  the camera jumps instead of gliding. Behind the globe, in the same canvas and frame, `components/night-sky.tsx` draws a 3D
  night sky: Bima Sakti (the Milky Way, a great circle of tiny stars and stamped glows) running past a constellation that spells PPIDK over ASIANIA (gold lines between stars, `LETTERS` in `night-sky.tsx`; it moves in from the screen edge if it would cross it),
  placed where the resting view sees the top right, and ~1,160 field stars at three depths. A perspective camera orbits with
  the globe's view, so the sky turns against the globe's face, near stars faster than far ones, and zooming flies it in
  (about 3,000 points a frame; glows are pre-drawn sprites). A CSS shooting star (`.auth-art::before`) crosses every 14 s.

- **Home** (`.home-flight`): the stage is sticky and the section is three quarters of a screen
  (40% on phones) per step of `STEPS` (`--flight-steps`): the hero, then each region that has a chapter (South East,
  East, South and Central Asia, Oceania, then "Others" for any other country) followed by each of its countries, then all of them. One
  large region title (Lora regular, as the About section titles; user: "make the region tittle font change to lora") shows at a time (`is-active`, labels `t.map.regions`), left-aligned at the same inset as
  the cards (`--card-x` / `--card-y` on the stage); it leaves when the region's country cards arrive. On each country step the camera closes on it and its two cards glide up over
  the scene, the photo slower than the info card. They alternate: info top left and photo bottom
  right, then photo top left and info bottom right. The cards are solid black with a very soft white shadow (`--card-glow` on `.universe`, shared by every home card: these, the event and news rail cards and the `holo` panels). The info card is `SlideContent` from
  `ppi-slider.tsx`, filled from the chapter (name, description, contact person and role, e-mail, phone, and only the
  links it has: the chapter's `website` is the first icon of the row when set, via the "Website" entry of `SOCIAL_LINKS`, also on the map card); the photo is its scenery image (no scenery, no photo card). One card pair per country: the first chapter of that country. The canvas sets
  `--flight-hero` / `--flight-list` and `data-chapter` (`hero`, `route`, `overview`) on the section
  and `--card-t` / `--card-o` on each `.home-flight__cards[data-step]`. The hero text keeps the
  `home-hero` class for the site-wide button look. The title is `home.heroTitleTop` over `heroTitleBottom` (the long short-name, same in both languages); `organisation-name.test.ts` allows the old name spelling only on the `heroTitleTop` dictionary line. A "Skip" chip (white border, transparent, an arrow at its right that loops downward; static with reduced motion; `.home-flight__skip`, `t.home.skip`) sits at the stage's bottom right, slides in from the right at the first country and back out at the last (hand-off) step (`skipRange` in `src/lib/globe.ts`; `data-skip` on the section, set by `globe.tsx`; always shown with reduced motion) and smooth-scrolls to the welcome message (`#sambutan`; `components/skip-link.tsx`, a plain jump with reduced motion). The welcome's photo, name and text come from the admin Public Page (`server/welcome.ts`, `cacheTag("welcome")`, minutes); it loads on its own (`HomeWelcome` in a `Suspense` with `WelcomeSkeleton`), so the globe and the rest of the page do not wait for it. There is no built-in text or photo: while no text is saved (or the read fails, logged as `home_welcome_failed`) the section is not drawn, and a missing photo or name is simply left out. The skip chip then has no target. The welcome (`.home-welcome`) is pulled up 40svh (`--welcome-lift`) under the end of the stage (motion allowed only), so its `.holo` rise-in starts as the globe becomes the dot; `5 × --space-16` of space below it separates it from the events band. The stage has no frame or fill: the globe floats in the
  night sky behind it, which turns with the globe from the first frame. A last `orbit` step (after the overview) shrinks
  the globe onto the constellation's brightest star (the foot of the first P) and fades it into it: `universe.tsx` writes that star's screen
  position to `src/lib/satellite.ts` every frame, `globe.tsx` flies to it (`handoff` in `src/lib/globe.ts`) and
  writes back how far it got, so the sky then draws a small white dot there. The hero globe sits low (`HERO.rise` 1.25,
  well under half shows; `HERO` and `OVERVIEW` live in `src/lib/globe.ts`) and the hero title is centred in the stage.
  Events and news below are unchanged.
- **About**: no globe; it opens on its own dark hero (see About Us).

The flight plays on every device, reduced motion too (user: "The scrolling animation should always work whatever the
devices are"); only the sign-in globe, which is not scroll-driven, stays still with reduced motion. The canvas stops while off screen. Poppins 300 (`--font-light`) is loaded
for the large titles.
