import { cookies } from "next/headers";
import { Suspense } from "react";
import { NEWS_CATEGORIES } from "@website/domain/content";
import { PageHero } from "@/components/page-hero";
import {
  FilterBar,
  FilterChoice,
  FilterSearch,
  ListPage,
  ListResults,
} from "@/components/list-filters";
import { NewsCards } from "@/components/news-cards";
import { CardsSkeleton } from "@/components/site-skeleton";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { Localized, pageMetadata } from "@/i18n/localized";
import { newsHref, newsQuery, NEWS_TIME_RANGES, pageOfNews } from "@/lib/news-query";
import { publicNews } from "@/server/news";

export const generateMetadata = () => pageMetadata("news");

export default function NewsPage({ searchParams }: PageProps<"/news">) {
  return (
    <ListPage
      hero={<Localized render={(t) => <PageHero title={t.pages.news} cue={t.about.scrollCue} />} />}
    >
      <Suspense fallback={<CardsSkeleton bar />}>
        <NewsList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function NewsList({ searchParams }: Pick<PageProps<"/news">, "searchParams">) {
  const query = newsQuery(await searchParams);
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const t = DICTIONARIES[language];
  const all = await publicNews();
  const { items, page, pages } = pageOfNews(all, query);
  const filtered =
    query.category !== null || query.tag !== null || query.q !== null || query.time !== null;
  const pills = [null, ...NEWS_CATEGORIES].map((category) => {
    const active = (query.category ?? null) === category;
    return {
      key: category ?? "all",
      label: category === null ? t.news.allCategories : t.news.categories[category],
      href: newsHref({ ...query, category: active ? null : category, page: 1 }, 1),
      active,
    };
  });
  return (
    <>
      <FilterBar
        action="/news"
        state={query}
        submitLabel={t.news.search}
        pills={pills}
        clear={filtered ? t.news.clear : undefined}
      >
        <FilterChoice
          icon="date"
          label={t.events.period}
          name="time"
          value={query.time ?? "year"}
          all={t.events.allPeriods}
          options={NEWS_TIME_RANGES}
          labelOf={(range) => t.events.periodOptions[range]}
        />
        <FilterSearch
          label={t.news.search}
          placeholder={t.news.searchPlaceholder}
          defaultValue={query.q ?? ""}
        />
        {query.tag && <input type="hidden" name="tag" value={query.tag} />}
      </FilterBar>

      <ListResults
        count={items.length}
        empty={all.length === 0 ? t.news.empty : t.events.noMatch}
        page={page}
        pages={pages}
        hrefOf={(n) => newsHref(query, n)}
        label={t.news.pagination}
      >
        <NewsCards items={items} t={t} />
      </ListResults>
    </>
  );
}
