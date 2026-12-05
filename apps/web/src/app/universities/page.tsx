import { cookies } from "next/headers";
import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { FilterBar, FilterChoice, FilterSearch, ListPage } from "@/components/list-filters";
import { SitePager } from "@/components/site-pager";
import { CardsSkeleton } from "@/components/site-skeleton";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { Localized, pageMetadata } from "@/i18n/localized";
import { countryName } from "@/lib/country-names";
import { pageOfUniversities } from "@/lib/university-query";
import { universityDirectory } from "@/server/universities-directory";

export const generateMetadata = () => pageMetadata("universities");

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

export default function UniversitiesPage({ searchParams }: PageProps<"/universities">) {
  return (
    <ListPage
      hero={
        <Localized
          render={(t) => <PageHero title={t.universities.title} cue={t.about.scrollCue} />}
        />
      }
    >
      <Suspense fallback={<CardsSkeleton bar />}>
        <Directory searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function Directory({ searchParams }: Pick<PageProps<"/universities">, "searchParams">) {
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const t = DICTIONARIES[language].universities;
  const params = await searchParams;
  const directory = await universityDirectory();
  const country = first(params["country"]).toUpperCase();
  const query = first(params["q"]).trim().slice(0, 100).toLowerCase();
  const shown = directory
    .filter((c) => country === "" || c.countryCode === country)
    .map((c) => ({
      ...c,
      name: countryName(c.countryCode, language),
      campuses: c.campuses.filter(
        (u) => query === "" || `${u.name} ${u.city ?? ""}`.toLowerCase().includes(query),
      ),
    }))
    .filter((c) => c.campuses.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, language));
  const { visible, pages, page } = pageOfUniversities(shown, Number(first(params["page"])));
  const hrefOf = (n: number) => {
    const search = new URLSearchParams();
    if (country) search.set("country", country);
    if (query) search.set("q", query);
    if (n > 1) search.set("page", String(n));
    const text = search.toString();
    return text ? `/universities?${text}` : "/universities";
  };

  return (
    <>
      <FilterBar action="/universities" state={{ country, query }} submitLabel={t.searchButton}>
        <FilterChoice
          icon="region"
          label={t.country}
          name="country"
          value={country}
          all={t.allCountries}
          options={directory.map((c) => c.countryCode)}
          labelOf={(code) => countryName(code, language)}
        />
        <FilterSearch label={t.search} maxLength={100} defaultValue={query} />
      </FilterBar>
      {visible.length === 0 ? <p>{t.empty}</p> : null}
      {visible.map((c) => (
        <section key={c.countryCode}>
          <h2>
            <a href={`/map?country=${c.countryCode}`}>{c.name}</a> <small>({c.total})</small>
          </h2>
          <ul>
            {c.campuses.map((u) => (
              <li key={u.id}>
                {u.name}
                {u.city ? <small> · {u.city}</small> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {pages > 1 && <SitePager page={page} pages={pages} hrefOf={hrefOf} label={t.pagination} />}
    </>
  );
}
