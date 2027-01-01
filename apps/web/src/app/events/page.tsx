import { cookies } from "next/headers";
import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { EventCards } from "@/components/event-cards";
import {
  FilterBar,
  FilterChoice,
  FilterInput,
  FilterSearch,
  ListPage,
  ListResults,
  eventCategoryPills,
} from "@/components/list-filters";
import { CardsSkeleton } from "@/components/site-skeleton";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { Localized, pageMetadata } from "@/i18n/localized";
import { TIME_RANGES, eventQuery, eventsHref, pageOfEvents } from "@/lib/event-query";
import { activeChapters } from "@/server/chapters";
import { listedEvents } from "@/server/events";

export const generateMetadata = () => pageMetadata("events");

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <ListPage
      hero={
        <Localized render={(t) => <PageHero title={t.pages.events} cue={t.about.scrollCue} />} />
      }
    >
      <Suspense fallback={<CardsSkeleton bar />}>
        <EventList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function EventList({ searchParams }: Pick<PageProps<"/events">, "searchParams">) {
  const query = eventQuery(await searchParams);
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const t = DICTIONARIES[language];
  const [all, chapters] = await Promise.all([listedEvents(), activeChapters()]);
  const { items, page, pages } = pageOfEvents(all, query);
  const filtered =
    query.category !== null ||
    query.q !== null ||
    query.ppi !== null ||
    query.from !== null ||
    query.to !== null;
  const emptyText =
    all.length === 0
      ? t.events.empty
      : !filtered && query.time === "upcoming"
        ? t.events.noUpcoming
        : t.events.noMatch;
  return (
    <>
      <FilterBar
        action="/events"
        state={query}
        submitLabel={t.events.search}
        pills={eventCategoryPills(t.events, query.category, (category) =>
          eventsHref({ ...query, category, page: 1 }, 1),
        )}
        clear={filtered ? t.events.clear : undefined}
      >
        <FilterChoice
          icon="date"
          label={t.events.period}
          name="time"
          value={query.time}
          options={TIME_RANGES.filter((range) => range !== "custom")}
          labelOf={(range) => t.events.periodOptions[range]}
        >
          {query.time === "custom" && (
            <>
              <FilterInput icon="date" type="date" name="from" defaultValue={query.from ?? ""} />
              <span aria-hidden="true">–</span>
              <FilterInput icon="date" type="date" name="to" defaultValue={query.to ?? ""} />
            </>
          )}
        </FilterChoice>
        <FilterChoice
          icon="region"
          label={t.events.ppi}
          name="ppi"
          value={query.ppi ?? ""}
          all={t.events.allPpis}
          options={chapters.map((c) => c.id)}
          labelOf={(id) => chapters.find((c) => c.id === id)?.name ?? id}
        />
        <FilterSearch
          label={t.events.search}
          placeholder={t.events.searchPlaceholder}
          defaultValue={query.q ?? ""}
        />
      </FilterBar>

      <ListResults
        count={items.length}
        empty={emptyText}
        page={page}
        pages={pages}
        hrefOf={(n) => eventsHref(query, n)}
        label={t.news.pagination}
      >
        <EventCards items={items} t={t} />
      </ListResults>
    </>
  );
}
