import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { FilterBar, FilterChoice, FilterSearch, ListPage } from "@/components/list-filters";
import { CardsSkeleton } from "@/components/site-skeleton";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { Localized, pageMetadata } from "@/i18n/localized";
import { countryName } from "@/lib/country-names";
import { universitySections } from "@/lib/university-query";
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
  const { universities: t, locale } = DICTIONARIES[language];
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
  const filtered = country !== "" || query !== "";
  const sections = universitySections(shown, first(params["open"]), filtered);
  const hrefOf = (open: string) => {
    const search = new URLSearchParams({
      ...(country && { country }),
      ...(query && { q: query }),
      ...(open && { open }),
    });
    return search.size > 0 ? `/universities?${search}` : "/universities";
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
      {sections.length === 0 && <p>{t.empty}</p>}
      <div className="campus-list">
        {sections.map((c) => (
          <section key={c.countryCode}>
            <h2>
              <CountryHeading href={filtered ? null : hrefOf(c.toggle)} open={c.open}>
                {c.name} <small>{c.total.toLocaleString(locale)}</small>
              </CountryHeading>
            </h2>
            {c.open && (
              <div className="campus-list__body">
                <a href={`/map?country=${c.countryCode}`}>{t.onMap}</a>
                <ul>
                  {c.campuses.map((u) => (
                    <li key={u.id}>
                      {u.name}
                      {u.city && <small> · {u.city}</small>}
                    </li>
                  ))}
                </ul>
                {c.more && (
                  <p>
                    <Link
                      className="campus-list__more"
                      href={hrefOf(c.more)}
                      replace
                      scroll={false}
                      prefetch={false}
                    >
                      {t.more}
                    </Link>{" "}
                    <small>
                      {c.campuses.length.toLocaleString(locale)} / {c.total.toLocaleString(locale)}{" "}
                      {t.shown}
                    </small>
                  </p>
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

/** Opens or closes the country; with a filter (`href` null) every match is open and there is nothing to toggle. */
function CountryHeading(props: { href: string | null; open: boolean; children: ReactNode }) {
  if (!props.href) return props.children;
  return (
    <Link href={props.href} aria-expanded={props.open} replace scroll={false} prefetch={false}>
      {props.children}
    </Link>
  );
}
