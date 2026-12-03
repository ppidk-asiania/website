# Cron jobs and incoming webhooks

## What it does

Work that must happen without a visitor (reminders, retries, newsletter batches) runs as a
**cron job**: cPanel → Cron Jobs calls `GET https://admin.<domain>/cron/<job>` with a bearer
secret; the job handles one bounded batch and answers a JSON summary. Third-party callbacks
arrive as **webhooks** at `POST /webhooks/<provider>` (DEC-5).

## Where it lives

- Cron: `src/server/cron.ts` (`CRON_JOBS`, `createCronRoute`), route `src/app/cron/[job]/route.ts`.
- Webhooks: `ADMIN_WEBHOOK_PATHS` in `src/server/request-guard.ts`; `verifyHmacSignature` in
  `@website/security`; `createSqlWebhookEventStore` in `@website/db/sql`.
- Tests: `tests/security/cron-and-webhooks.test.ts`.

## How to use it

One-time on the server (cPanel Terminal):

```bash
mkdir -p ~/.config/ppidk
printf '%s' '<CRON_SECRET value>' > ~/.config/ppidk/cron-secret
chmod 600 ~/.config/ppidk/cron-secret
```

Then one line per job in **cPanel → Cron Jobs** (the interval depends on the job and on the
shortest interval the hosting plan allows, see `docs/deployment.md#limits`):

```bash
curl -fsS --max-time 50 -H "Authorization: Bearer $(cat ~/.config/ppidk/cron-secret)" https://admin.<domain>/cron/<job> >/dev/null
```

| Job                  | Schedule                                                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `noop`               | once, by hand, after set-up                                   | Answers `{ processed: 0 }`: checks the wiring.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `newsletter-send`    | every 5 minutes                                               | Sends the next 100 recipients of the oldest due campaign (scheduled time reached, or already sending); `packages/domain/docs/newsletter.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `expire`             | once a day (e.g. 03:17)                                       | Deletes up to 500 expired rows each of `rateLimits`, `webauthnChallenges`, `webhookEvents`, `attendanceCodes`, `whatsappConversations`, `pageViewVisits`, `letterArchiveGuests`, `logEntries` (log rows not seen for 30 days) and `webVitals` (daily speed rows after 30 days), and `jobs` (finished jobs after 7 days, failed after 30; `deleteExpired`, `packages/db/docs/database.md`), then removes unit documents (and their files) deleted more than 30 days ago and the image files of gallery albums deleted more than 14 days ago (the audit revert window; summary `albumsPurged`).                                                                                               |
| `meeting-reminders`  | every minute (or the shortest interval allowed, up to 15 min) | Start reminders in the 15 minutes before a meeting, end reminders in the hour after it, once per person (`meeting:{id}:start:{uid}:{startsAtMs}` / `meeting:{id}:end:{uid}`); `packages/domain/docs/meetings.md`. Also (step 11.5): interview reminders 30 minutes before a booked interview, to the applicant and the interviewer, once per person (`interview:{applicationId}:start:{uid}:{startsAtMs}`; `createInterviewReminders` in `src/server/interviews.ts`; the summary adds `interviewMessages`). No separate cron line.                                                                                                                                                          |
| `zoom-rooms`         | every 10 minutes                                              | Creates the Zoom meeting for up to 10 approved bookings that have no room yet, then closes up to 10 approved bookings whose end has passed and that have no `closedAt` (a lost `meeting.ended` webhook; summary `{ tried, created, closed }`; `packages/domain/docs/zoom.md`).                                                                                                                                                                                                                                                                                                                                                                                                              |
| `recording-archive`  | every 5 minutes                                               | Lists new Zoom recording sessions and moves one 8 MB chunk of one file to Google Drive (`packages/domain/docs/zoom.md` → Recording archive).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ai-jobs`            | every 5 minutes                                               | [OWNER] cron line. Takes ONE queued application analysis per call (`queued` → `running`), asks the model, stores the result or the error; no automatic retry; leaves the queue alone without `ANTHROPIC_API_KEY` (`packages/domain/docs/recruitment.md`, AI analysis). One call can take up to a minute: the `--max-time 50` of curl only cuts the connection, the server keeps going.                                                                                                                                                                                                                                                                                                      |
| `jobs`               | every minute                                                  | [OWNER] cron line. Runs the job queue (DEC-33, `jobs` collection): takes up to 10 due jobs, runs each one in turn and stops starting new ones after 20 s (the rest go back to the queue without using a try). A failed job is tried again after 1 min, 5 min, 30 min and 2 h, then marked `failed` (kept 30 days, error text on the row). A call that dies mid-job leaves it `running`; it is taken again after 10 minutes. First kind: `message-retry` (the "send failed certificate e-mails again" button; payload is the message-log id only). Summary: `claimed`, `done`, `retried`, `failed`.                                                                                          |
| `deadline-reminders` | once a day (e.g. 07:13)                                       | M6: interviews tomorrow (UTC day, one reminder per booked choice) to the applicant; open milestones of approved/running programmes and unsubmitted LPJs due within 3 days, and unsubmitted LPJs past due, to the PICs. On Thursday (UTC) only: the PICs of RUNNING programmes with no check-in for the current UTC week get one message (`reminder:checkin:{programId}:{weekStartUtc}:{uid}`). Items still out after their return day (N7.2) get ONE reminder per loan ever (`reminder:loan:{loanId}:{uid}`, or `…:email` for an outsider); a loan is late only the day after `to`. Once per person and due date (`reminder:{type}:{id}:{date}:{uid}`); `src/server/deadline-reminders.ts`. |
| `event-feeds`        | once a day (e.g. 04:23)                                       | Imports the events of every active PPI that has an events feed (.ics or the PPI Tiongkok page) into `eventFeeds`, in parallel, 10 s per feed; a failing feed keeps its last good events and stores the error, shown on the PPI form (it is tried again at the next daily run; call the job by hand to retry sooner). Summary: `feeds`, `failed`, `events`, `removed`; `packages/domain/docs/organization.md` → Events feed.                                                                                                                                                                                                                                                                 |

Adding a job: write it as `() => Promise<summary>` in `CRON_JOBS` (or, when it needs stores or
the messenger, next to `newsletter-send` in the `cronRoute` jobs of `src/server/wiring.ts`), idempotent (use meaningful
keys so a repeated call changes nothing), one bounded batch per call (target < 30 s), progress
stored in the database; then add its row above and its crontab line on the server.

Adding a webhook provider: add `/webhooks/<provider>` to `ADMIN_WEBHOOK_PATHS` (skips ONLY the
origin check; rate limit and no-store still apply), create `src/app/webhooks/<provider>/route.ts`
that (1) limits the body size, (2) checks the signature with `verifyHmacSignature` (and the
timestamp tolerance), (3) calls `record(provider, eventId, now)` and stops when it returns false
(replay), (4) does the work and answers a short generic body.

## Rules and assumptions

- Wrong or missing secret → 401 (also for unknown jobs, so job names are not revealed);
  unknown job → 404; a failing job → 500 with a generic body, the error goes to `stderr.log`.
- The secret is compared in constant time (`bearerTokenMatches`) and never written in the
  repository or in the crontab line itself.
- Cron and webhook paths never redirect to sign-in (no session).
- `webhookEvents/{provider}_{eventId}` keeps 30 days (`expiresAt`, TTL policy).

## Configuration

`CRON_SECRET` (admin, ≥ 32 characters) — `docs/environment.md`. Each provider's webhook secret
is added with that provider's step.
