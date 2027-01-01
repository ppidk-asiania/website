import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { isPast, isRegistrationOpen } from "@website/domain/events";
import { formatMoney, isValidSlug } from "@website/domain/shared";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { cityOf, formatEventDate, formatEventTimeRange } from "@/lib/event-time";
import { eventFormLinks, publicEventBySlug } from "@/server/events";
import { publicAlbumForEvent } from "@/server/gallery";
import { getSignedInUser } from "@/server/session";
import { RegisterButton } from "./register-button";

export const instant = false;

const find = async (slug: string) => (isValidSlug(slug) ? publicEventBySlug(slug) : null);

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = await find((await params).slug);
  if (!event) return {};
  const description = event.description.slice(0, 200) || undefined;
  return {
    title: event.title,
    description,
    openGraph: {
      title: event.title,
      description,
      images: event.bannerImage ? [event.bannerImage.url] : [],
    },
  };
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = await find((await params).slug);
  if (!event) notFound();
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const t = DICTIONARIES[language];
  const now = new Date();
  const open = isRegistrationOpen(
    { ...event, published: true, deletedAt: null, publishAt: null },
    now,
  );
  const past = isPast(event, now);
  const [user, album, calls] = await Promise.all([
    open && !event.registrationUrl && !event.registration ? getSignedInUser() : null,
    open ? null : publicAlbumForEvent(event.id),
    event.cancelledAt ? [] : eventFormLinks(event.id, now),
  ]);
  const hasRecap = event.finalAttendance !== null || event.attendanceNote || event.recapUrl;

  return (
    <main className="site-event">
      {event.bannerImage && (
        // eslint-disable-next-line @next/next/no-img-element -- Storage serves sized WebP
        <img
          className="site-event__banner"
          src={event.bannerImage.url}
          width={event.bannerImage.width}
          height={event.bannerImage.height}
          alt=""
        />
      )}
      <div className="site-event__inner">
        <header className="site-event__head">
          <h1 className="site-event__title">{event.title}</h1>
          <p className="site-event__meta">
            {formatEventDate(event.startsAt, event.timezone, t.locale)}
            {event.location && (
              <>
                <span aria-hidden="true">•</span>
                {cityOf(event.location)}
              </>
            )}
            <span aria-hidden="true">•</span>
            {t.events.types[event.type]}
            <span aria-hidden="true">|</span>
            {formatEventTimeRange(event.startsAt, event.endsAt, event.timezone, t.locale)}
          </p>

          {event.cancelledAt && (
            <p className="site-event__notice" role="status">
              <strong>{t.events.cancelled}</strong>
              {event.cancelReason && <> {event.cancelReason}</>}
            </p>
          )}

          <div className="site-event__actions">
            {past ? (
              <p className="site-muted site-event__closed">{t.events.ended}</p>
            ) : !open ? (
              <>
                <button className="site-event__button" type="button" disabled aria-disabled="true">
                  {t.events.register}
                </button>
                <p className="site-muted site-event__closed">{t.events.closed}</p>
              </>
            ) : event.registrationUrl ? (
              <a
                className="site-event__button"
                href={event.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.events.register}
              </a>
            ) : event.registration ? (
              <a className="site-event__button" href={`/events/${event.slug}/register`}>
                {t.events.register}
              </a>
            ) : user ? (
              <RegisterButton
                slug={event.slug}
                labels={{
                  register: t.events.register,
                  registering: t.events.registering,
                  confirmed: t.events.confirmed,
                  waitlisted: t.events.waitlisted,
                  closed: t.events.closed,
                  profileNeeded: t.events.profileNeeded,
                  captchaFailed: t.events.captchaFailed,
                  failed: t.events.failed,
                  signInToRegister: t.events.signInToRegister,
                }}
              />
            ) : (
              <a
                className="site-event__button"
                href={`/login?next=${encodeURIComponent(`/events/${event.slug}`)}`}
              >
                {t.events.register}
              </a>
            )}
            {calls
              .filter((call) =>
                call.kind === "evaluation" ? past : call.kind === "committeeEval" || !past,
              )
              .map((call) => (
                <a key={call.token} className="site-event__button" href={`/f/${call.token}`}>
                  {t.events.formLinks[call.kind]}
                </a>
              ))}
          </div>
          {event.fee && (
            <p className="site-muted">
              {t.events.fees}:{" "}
              {event.fee.categories
                .map(
                  (c) =>
                    `${c.label} ${formatMoney({ amountMinor: c.amountMinor, currency: event.fee!.currency })}`,
                )
                .join(" · ")}
              {event.fee.earlyUntil && (
                <>
                  {" "}
                  (
                  {t.events.earlyUntil.replace(
                    "{date}",
                    event.fee.earlyUntil.toISOString().slice(0, 10),
                  )}
                  )
                </>
              )}
            </p>
          )}
        </header>

        {past && (hasRecap || album) && (
          <section className="site-event__after">
            {event.finalAttendance !== null && (
              <p>
                <strong>{t.events.attendance}:</strong> {event.finalAttendance}
                {event.attendanceNote && ` (${event.attendanceNote})`}
              </p>
            )}
            {event.finalAttendance === null && event.attendanceNote && (
              <p>{event.attendanceNote}</p>
            )}
            {event.recapUrl && (
              <p>
                <a href={event.recapUrl} target="_blank" rel="noopener noreferrer">
                  {t.events.recap}
                </a>
              </p>
            )}
            {album && (
              <>
                <p>
                  <a href={`/gallery/${album.slug}`}>{t.gallery.eventAlbum}</a>
                </p>
                <ul className="site-event__photos">
                  {album.images.slice(0, 6).map((image) => (
                    <li key={image.path}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP) */}
                      <img src={image.thumbUrl} alt="" loading="lazy" />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        <div className={event.speakers.length > 0 ? "site-event__columns" : undefined}>
          <section className="site-event__about">
            <h2 className="site-event__heading">{t.events.about}</h2>
            <div className="site-event__text">
              {event.description.split(/\n{2,}/).map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
            {event.schedule.length > 0 && (
              <section className="site-event__schedule">
                <h2 className="site-event__heading">{t.events.schedule}</h2>
                {event.schedule.map((row, i) => (
                  <div className="site-event__schedule-row" key={i}>
                    {row.time && <strong>{row.time}</strong>}
                    {row.title}
                  </div>
                ))}
              </section>
            )}
          </section>
          {event.speakers.length > 0 && (
            <section className="site-event__speakers">
              <h2 className="site-event__heading">{t.events.speakers}</h2>
              <ul>
                {event.speakers.map((s, i) => (
                  <li key={i}>
                    {s.photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP)
                      <img className="site-avatar" src={s.photo.thumbUrl} alt="" loading="lazy" />
                    )}
                    <span>
                      <strong>{s.name}</strong>
                      {s.description && <span className="site-muted">{s.description}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="site-event__partners">
          <h2 className="site-event__heading">{t.events.sponsors}</h2>
          {event.sponsors.length > 0 && (
            <ul className="site-logos">
              {event.sponsors.map((s) => (
                <li key={s.order} title={s.caption}>
                  {s.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP)
                    <img
                      className="site-logo"
                      src={s.logo.thumbUrl}
                      alt={s.caption}
                      loading="lazy"
                    />
                  ) : (
                    s.caption
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
