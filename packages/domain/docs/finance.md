# Finance

Finance requests (I1), the cash book (I2) and the cash report (I3), ported from PPIDK
`app/Support/Keuangan/{KeuanganService,BukuKasService}.php` (rules only). Money is the shared
`Money` type (DEC-8).

## What it does

A unit asks for money (or for approval of a budget plan); the treasurer checks the numbers, the
top desk authorises, the treasurer transfers manually and records it with the proof of
transfer; the requester then marks it done. There is no payment gateway.

```
draft ─→ submitted ─[treasurer review]─→ reviewed ─[top desk authorisation]─→ authorized
  ↑                                                                                │ mark paid
  └── revision ←── returned by the desk whose turn it is (clears BOTH desks)       ↓ (proof)
                                                                           paid ─→ done
           rejected by the desk whose turn it is → rejected (final)
```

## Money (DEC-8)

`@website/domain/shared` → `money.ts`: `Money { amountMinor, currency }` (integer minor units,
ISO 4217), `money`, `addMoney` (refuses mixing currencies), `minorDigits`, `formatMoney`
("IDR 1,500,000.00"), `toMinor` (typed amount → minor units, null when invalid) and
`decimalToMinor` (machine decimals from imports, "." only). `toMinor` accepts both
"1,500,000.50" and "1.500.000,50": with both marks the last is the decimal mark, a repeated mark
groups thousands, a single mark before exactly three digits groups thousands ("150.000"), any
other single mark is the decimal mark ("12,50"); anything ambiguous is refused, never guessed.
`@website/domain/store` re-exports `money`/`addMoney`/`Money`, so the store API and tests did not
change and store still imports nothing but the shared kernel. Minor digits are a fixed table
(JPY, KRW, VND = 0, others 2), not Intl: CLDR gives IDR 0 cash digits, ISO and PPIDK store 2, and
a stored amount must mean the same on every runtime. Amounts of different currencies are never
added or converted (PPIDK DECISIONS §27).

## Fields

| Field                     | Rule                                                                          |
| ------------------------- | ----------------------------------------------------------------------------- |
| `category`                | `receipt`, `disbursement`, `reimbursement`, `budget` (a plan, no money moves) |
| `orgUnitId`               | a unit of the active period; gives `orgUnitPath` (scope)                      |
| `title`                   | activity or purpose, ≤ 200                                                    |
| `amountMinor`, `currency` | integer ≥ 0; one of `FINANCE_CURRENCIES` (IDR and the region's currencies)    |
| `date`                    | plain date or null                                                            |
| `account`                 | destination account "Bank - number - name", ≤ 150                             |
| `fundSource`              | ≤ 100                                                                         |
| `programId`               | optional work programme; must belong to the active period (admin save)        |
| `documents[]`             | private PDFs (proposal, RAB, receipts), ≤ 10 MB each, at most 10              |

Required before submit (`REQUIRED_FIELDS`, PPIDK `WAJIB`; checked at submit, drafts may be
incomplete):

| Category      | Title | Amount > 0 | Date | Account | Fund source | Documents |
| ------------- | ----- | ---------- | ---- | ------- | ----------- | --------- |
| receipt       | ✓     | ✓          | ✓    | ✓       | ✓           | ✓         |
| disbursement  | ✓     | ✓          | ✓    | ✓       | ✓           |           |
| reimbursement | ✓     | ✓          |      | ✓       |             | ✓         |
| budget        | ✓     | ✓          | ✓    |         |             | ✓         |

## Rules

- **Separation of duties.** The requester (`createdBy`) never acts at a desk on their own request
  (review, authorise, return, reject, mark paid), whatever their roles. The top desk's
  authorisation must come from a different person than the treasurer's review. The top desk's
  title is the period's `coordinator` desk title (`deskTitle`, default "Sekretaris Jenderal"; see
  `organization.md`); the Finance page prints it. The LPJ sheet's approval line prints the signer
  desk's title.
- **Whose turn.** `submitted` is at the treasurer's desk (`finance.review`), `reviewed` at the
  top desk's (`finance.authorize`); only that desk may return or reject. A return needs a
  note, clears both desk stamps and counts `revisionRound`; a rejection needs a reason and is
  final (make a new request).
- **Mark paid** (`finance.pay`): only `authorized`; the amount actually transferred (> 0, same
  currency, may differ from the amount asked) and the proof PDF in one upload. The status and
  the requester are checked before the file is stored.
- **Edits** (fields, documents, delete) only in `draft` and `revision`, by `finance.edit` in the
  request's unit. Delete is soft (`deletedAt`).
- **Files** are private (`finance/{periodId}/{id}_{doc|proof}_{uuid8}.pdf`), served by
  `GET /api/finance/{id}/files?path=` to `finance.read` in scope, only when their sha256 still
  matches.
- **Audit**: every change is one transaction with its audit entry (module `finance`, not
  revertible: a desk step is undone by a return or a new request).
- **Notices** (J2, `apps/admin/docs/messaging.md`): submitted → `finance.review` holders,
  reviewed → `finance.authorize`, authorized → `finance.pay`; revision, rejected and paid → the
  requester. Key `finance:{id}:{status}:{version}:{uid}`.

## Cash book (I2)

`cashEntries/{id}`: lines of money that really moved, per board period, each in its own
currency (minor units). Three ways in, nothing else writes the book:

- **Mark paid** writes `cashEntries/{requestId}` in the SAME transaction as the request's
  `paid` status (`createSqlFinanceStore().pay`): a paid request without its line, or a line
  twice, would make the report lie. A line that already exists refuses the payment. Category
  map: receipt → in/receipt, disbursement → out/disbursement, reimbursement →
  out/reimbursement; **budget requests write nothing** (a plan, not a money movement). The line
  carries the amount actually paid, the payment day (UTC) and the proof.
- **Verified event payment** (N1.3, DEC-26) writes `cashEntries/{registrationId}` (in/event, source
  `event`) in the SAME transaction as the registration's `verified` state
  (`createSqlRegistrationStore().verifyPayment`); the id makes a second line impossible. The line
  carries the frozen amount, the event's currency and the verification day (UTC). It needs an
  active board period. A refund is a manual out line.
- **Manual lines** (`finance.cashbook`, global): opening balance, member dues, donations,
  receipts, bank interest, other income; activity, operational, reimbursement, disbursement,
  other spending. The category must belong to the kind (in/out); amount > 0; an optional unit of
  the period.

Lines are never edited or deleted here (a mistake is corrected by a new line); every line has an
audit entry (`resourceType: cashEntry`, not revertible).

## Cash report (I3)

`cashReport(entries, { from, to })` recomputes everything from the period's lines on every
request (the page and `GET /api/finance/report?from=&to=&format=csv|pdf`; the query chooses
the range only): one section **per currency, never added together**; `opening` = all lines
before `from` (so the range continues from the real balance), totals in and out, per-category
totals, rows by date then creation with the running balance, `closing`. Both ends inclusive,
either may be open; `from` after `to` is refused.

- **CSV** (standard library only): `currency,date,kind,category,description,in,out,balance,source`,
  an `opening` and a `closing` row per currency, amounts as plain decimals ("1500000.00"),
  UTF-8 with BOM, text cells quoted and prefixed with `'` when they start like a formula.
- **PDF**: `renderTablePdf` (`@website/pdf`), one table per currency with its totals.
- Both need `finance.export` held **globally** (the book is the organisation's), and each export
  is logged as a `data.export` security event (dataset `cash_report`, format, range).
- The page `/finance/cashbook` (global `finance.cashbook` or `finance.export`) shows the same
  report and the manual-entry form.

## Permissions (page `finance`)

`finance.read`, `finance.edit` (make requests for one's unit), extras `finance.review`
(treasurer), `finance.authorize` (top desk), `finance.pay` (mark paid with proof),
`finance.cashbook` (manual cash book lines) and `finance.export` (cash report CSV/PDF).
Unit-scoped assignments see and act on their unit's requests (and units below); global ones on
all; the cash book and its report need a global assignment.

Suggested roles for the Role Manager (roles are data, DEC-11; there is no seed script, create
them there): **Treasurer** = `finance.review` + `finance.pay` + `finance.cashbook` +
`finance.export`; **Top desk** = `finance.authorize` + `finance.export`; **Director /
requester** = `finance.edit` scoped to their unit.

## Where it lives

| Part    | File                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------- |
| Rules   | `packages/domain/src/finance/{requests,cashbook}.ts`, `packages/domain/src/shared/money.ts`          |
| Store   | `packages/db/src/sql/finance.ts` (`financeRequests`, `cashEntries`)                                  |
| Actions | `apps/admin/src/server/finance.ts`, wired in `wiring.ts` (`financeActions`)                          |
| PDF     | `packages/pdf/src/table.ts` (`renderTablePdf`)                                                       |
| Page    | `/finance`, `/finance/cashbook` (`finance-page.tsx`, `cashbook-page.tsx`, `finance-model.ts`)        |
| Routes  | `/api/finance/[id]/files` (documents, proof), `/api/finance/report` (CSV, PDF)                       |
| Tests   | `tests/unit/{finance,cashbook,admin-finance,table-pdf}.test.ts`, `tests/integration/finance.test.ts` |

## Import from PPIDK (block J, step 6.7, DEC-10)

Imported with the programmes (`packages/domain/docs/programs.md` → Import from PPIDK; mapping in
`packages/db/src/ppidk/programs.ts`, script `infrastructure/scripts/import-ppidk-programs.mjs`).

- Requests (`keuangan_pengajuan` → `financeRequests/ppidk-finance-<id>`): categories
  `penerimaan` → receipt, `pencairan` → disbursement, `reimburse` → reimbursement, `anggaran` →
  budget; statuses `diajukan` → submitted, `direview` → reviewed, `disetujui` → authorized,
  `dicairkan` → paid, `selesai` → done, `revisi` → revision, `ditolak` → rejected. All IDR
  (PPIDK had no currency column), 2 minor digits. Desks: treasurer and top desk with who,
  when and note; a rejection keeps PPIDK's reason (`uid` `ppidk`, at its last change: PPIDK did
  not record who rejected); `submittedAt` stays empty (not recorded); `doneAt` is PPIDK's last
  change. `programId` only when the programme is imported and of the same period (reported
  otherwise); `chapter_id` is not imported.
- Files: every `dokumen` PDF and the first `bukti_transfer` PDF are copied privately with
  `--files` (only real PDFs; others and missing files are reported). Extra proofs are reported
  (the platform keeps one per payment); a payment whose proof is not in the download keeps the
  empty placeholder and is never served.
- Cash book: every paid (or done) request writes `cashEntries/{requestId}` with
  `cashEntryFromRequest` (PPIDK's own line for it is not copied twice; a line whose request is not
  imported is reported); manual lines (`keuangan_transaksi` without `pengajuan_id`) become
  `cashEntries/ppidk-cash-<id>` with their category (`saldo_awal` → opening_balance, `lain` →
  other_in / other_out, …) and their first `bukti` PDF as proof.

## Donations (N5.4)

Money is sent outside the platform (DEC-26). `donationChannels` (label, how to send, QR image,
upload preset `donation`, currency, published) are managed on the admin Finance > Donations page with the extra
`finance.donations`. A signed-in member opens `/donate`, picks a published channel, types the
amount (converted to minor units with the channel's currency), an optional message, "show my name"
and uploads an image or PDF proof (private, up to 5 MB): `donations/{id}` is `pending`. A holder of
`finance.donations` verifies or rejects it (a rejection needs a reason; the donor is told); the
verifier is never the donor. Verify is one transaction: the donation becomes `verified` and ONE
cash book income line (`cashEntryFromDonation`: category donation, source donation, id = donation
id) is written; a second verify writes nothing. The wall of supporters (`/donate`) lists verified
donations by name only when the donor chose it (otherwise "Anonymous") and never shows amounts. A
hidden channel takes no new donation but keeps its past ones. `finance.export` downloads all
donations as CSV (the export is logged). The dashboard queue "Donations waiting for a check" goes
to `finance.donations`. Not built: online payment, recurring donations, tax receipts, a new proof
after a rejection (the donor sends a new donation). Code: `packages/domain/src/organizations/donations.ts`,
`packages/db/src/sql/donations.ts`, `apps/admin/src/server/donations.ts`,
`apps/web/src/server/donation-upload.ts`. Tests: `tests/integration/donations.test.ts`.

## Assumptions

- `programId` (optional) must be a programme of the active period; the admin save checks it.
- The cash book is per board period (as PPIDK); a new period starts with a manual opening
  balance line.
- Documents and proof are PDFs only (the private-file block); a phone screenshot must be saved as
  PDF first.
