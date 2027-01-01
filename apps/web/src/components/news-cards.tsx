import type { PublicNews } from "@website/domain/content";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatEventDate } from "@/lib/event-time";

export function NewsCards({ items, t }: { items: readonly PublicNews[]; t: Dictionary }) {
  return (
    <ul className="site-cards">
      {items.map((n) => (
        <li key={n.slug} className="site-card">
          {n.featuredImage && (
            // eslint-disable-next-line @next/next/no-img-element -- Storage serves a 480 px WebP thumbnail
            <img
              className="site-card__image"
              src={n.featuredImage.thumbUrl}
              alt=""
              loading="lazy"
            />
          )}
          <p className="site-card__meta">
            {formatEventDate(n.publishAt, "UTC", t.locale)}
            <span aria-hidden="true">•</span>
            {t.news.categories[n.category]}
          </p>
          <h3 className="site-card__title">
            <a href={`/news/${n.slug}`}>{n.title}</a>
          </h3>
          <p className="site-muted site-card__excerpt">{n.summary}</p>
        </li>
      ))}
    </ul>
  );
}

/** The home "Latest News" cards: the same tall photo card as the past events. */
export function NewsRailCards({ items, t }: { items: readonly PublicNews[]; t: Dictionary }) {
  return items.map((n) => (
    <li key={n.slug} className="past-event">
      {n.featuredImage && (
        // eslint-disable-next-line @next/next/no-img-element -- Storage serves a sized WebP
        <img className="past-event__image" src={n.featuredImage.url} alt="" loading="lazy" />
      )}
      <div className="past-event__body">
        <span className="past-event__tag">{t.news.categories[n.category]}</span>
        <h3 className="past-event__title">{n.title}</h3>
        <p className="past-event__date">{formatEventDate(n.publishAt, "UTC", t.locale)}</p>
        <a
          className="past-event__action"
          href={`/news/${n.slug}`}
          aria-label={`${t.home.eventsReadMore}: ${n.title}`}
        >
          {t.home.eventsReadMore}
        </a>
      </div>
    </li>
  ));
}
