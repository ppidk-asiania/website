import { cookies } from "next/headers";
import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { AlbumCards } from "@/components/album-cards";
import {
  FilterBar,
  FilterChoice,
  FilterSearch,
  ListPage,
  ListResults,
  eventCategoryPills,
} from "@/components/list-filters";
import { CardsSkeleton } from "@/components/site-skeleton";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { Localized, pageMetadata } from "@/i18n/localized";
import { TIME_RANGES, albumQuery, albumsHref, pageOfAlbums } from "@/lib/event-query";
import { activeChapters } from "@/server/chapters";
import { publicEvents } from "@/server/events";
import { publicAlbums } from "@/server/gallery";

export const generateMetadata = () => pageMetadata("gallery");

export default function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  return (
    <ListPage
      hero={
        <Localized render={(t) => <PageHero title={t.pages.gallery} cue={t.about.scrollCue} />} />
      }
    >
      <Suspense fallback={<CardsSkeleton bar />}>
        <AlbumList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function AlbumList({ searchParams }: Pick<PageProps<"/gallery">, "searchParams">) {
  const t = DICTIONARIES[languageFrom((await cookies()).get(LANG_COOKIE)?.value)];
  const query = albumQuery(await searchParams);
  const [albums, events, chapters] = await Promise.all([
    publicAlbums(),
    publicEvents(),
    activeChapters(),
  ]);
  // Read from the event, not the album, so an album follows its event's PPI when it changes.
  const chapterOf = new Map(events.map((e) => [e.id, e.chapterId]));
  const { items, page, pages } = pageOfAlbums(albums, query, chapterOf);
  const filtered =
    query.category !== null || query.q !== null || query.ppi !== null || query.time !== null;
  return (
    <>
      <FilterBar
        action="/gallery"
        state={query}
        submitLabel={t.events.search}
        pills={eventCategoryPills(t.events, query.category, (category) =>
          albumsHref({ ...query, category }),
        )}
        clear={filtered ? t.events.clear : undefined}
      >
        <FilterChoice
          icon="date"
          label={t.events.period}
          name="time"
          value={query.time ?? ""}
          all={t.events.allPeriods}
          options={TIME_RANGES.filter((range) => range !== "custom")}
          labelOf={(range) => t.events.periodOptions[range]}
        />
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
        empty={albums.length === 0 ? t.gallery.empty : t.events.noMatch}
        page={page}
        pages={pages}
        hrefOf={(n) => albumsHref(query, n)}
        label={t.news.pagination}
      >
        <AlbumCards items={items} t={t} />
      </ListResults>
    </>
  );
}
