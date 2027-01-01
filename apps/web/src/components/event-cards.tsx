import type { PublicEvent } from "@website/domain/events";
import type { Dictionary } from "@/i18n/dictionaries";
import { cityOf, formatEventCardDate, formatEventDays } from "@/lib/event-time";
import type { ExternalEvent } from "@/server/external-events";

/** Our event's page, or an imported event's page on its PPI's site (null when it has none). */
const href = (e: PublicEvent | ExternalEvent): string | null =>
  "url" in e ? e.url : `/events/${e.slug}`;

export function EventCards({
  items,
  t,
}: {
  items: readonly (PublicEvent | ExternalEvent)[];
  t: Dictionary;
}) {
  return (
    <ul className="site-cards">
      {items.map((e) => (
        <li key={e.slug} className="site-card">
          {e.bannerImage && (
            // eslint-disable-next-line @next/next/no-img-element -- Storage serves a 480 px WebP thumbnail
            <img className="site-card__image" src={e.bannerImage.thumbUrl} alt="" loading="lazy" />
          )}
          <p className="site-card__meta">
            {formatEventDays(e.startsAt, e.endsAt, e.timezone, t.locale)}
            {e.location && (
              <>
                <span aria-hidden="true">•</span>
                {cityOf(e.location)}
              </>
            )}
            <span aria-hidden="true">•</span>
            {t.events.types[e.type]}
          </p>
          <h3 className="site-card__title">
            {href(e) ? <a href={href(e) ?? ""}>{e.title}</a> : e.title}
          </h3>
          <p className="site-muted site-card__excerpt">{e.description}</p>
        </li>
      ))}
    </ul>
  );
}

interface WideCard {
  readonly href: string;
  readonly tag: string;
  readonly title: string;
  readonly meta: string;
  readonly image: string | null;
}

/** Wide photo cards of the home events row: title and date bottom-left, read-more button bottom-right. */
function WideCards({ cards, t }: { cards: readonly WideCard[]; t: Dictionary }) {
  return cards.map((c) => (
    <li key={c.href + c.title} className="event-wide">
      {c.image && (
        // eslint-disable-next-line @next/next/no-img-element -- Storage serves a sized WebP
        <img className="event-wide__image" src={c.image} alt="" loading="lazy" />
      )}
      <div className="event-wide__text">
        <span className="past-event__tag">{c.tag}</span>
        <h3 className="event-wide__title">{c.title}</h3>
        <p className="event-wide__meta">{c.meta}</p>
      </div>
      <a
        className="event-wide__action"
        href={c.href}
        aria-label={`${t.home.eventsReadMore}: ${c.title}`}
      >
        {t.home.eventsReadMore}
      </a>
    </li>
  ));
}

export function PastEventCards({ items, t }: { items: readonly PublicEvent[]; t: Dictionary }) {
  const cards = items.map((e) => ({
    href: `/events/${e.slug}`,
    tag: t.events.types[e.type],
    title: e.title,
    meta: formatEventCardDate(e.startsAt, e.endsAt, e.timezone, t.locale),
    image: e.bannerImage?.url ?? null,
  }));
  return <WideCards cards={cards} t={t} />;
}
