import { cookies } from "next/headers";
import {
  filterBoard,
  OPPORTUNITY_TYPES,
  type OpportunityType,
} from "@website/domain/opportunities";
import { PageHero } from "@/components/page-hero";
import { FilterBar, FilterChoice, ListPage } from "@/components/list-filters";
import { NewsCards } from "@/components/news-cards";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { publicNews } from "@/server/news";
import { appliedStatuses, mentorshipLink, opportunitiesFor } from "@/server/opportunities";
import { getSignedInUser } from "@/server/session";
import { OpportunityList, postingCountry } from "./opportunity-list";
import { pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("opportunities");
export const instant = false;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function OpportunitiesPage({ searchParams }: PageProps<"/opportunities">) {
  const params = await searchParams;
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const t = DICTIONARIES[language];
  const [board, user, mentorship] = await Promise.all([
    opportunitiesFor("board"),
    getSignedInUser(),
    mentorshipLink(),
  ]);
  const applied = user ? await appliedStatuses(user.uid) : new Map<string, string>();
  const nameOf = (code: string) => postingCountry(code, t.opportunities, language);
  const countries = [...new Set(board.map((o) => o.country))].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b), language),
  );
  const type = OPPORTUNITY_TYPES.find((v): v is OpportunityType => v === one(params["type"]));
  const country = countries.find((c) => c === one(params["country"]));
  const items = filterBoard(board, { type: type ?? null, country: country ?? null });
  const guides = (await publicNews()).filter((n) => n.category === "career");
  const labels = t.opportunities;

  return (
    <ListPage hero={<PageHero title={labels.title} cue={t.about.scrollCue} />}>
      <FilterBar action="/opportunities" state={{ type, country }}>
        <FilterChoice
          icon="tag"
          label={labels.type}
          name="type"
          value={type ?? ""}
          all={labels.allTypes}
          options={OPPORTUNITY_TYPES}
          labelOf={(v) => labels.types[v]}
        />
        <FilterChoice
          icon="region"
          label={labels.country}
          name="country"
          value={country ?? ""}
          all={labels.allCountries}
          options={countries}
          labelOf={nameOf}
        />
      </FilterBar>
      {mentorship ? (
        <p>
          <a className="ui-button" href={mentorship}>
            {labels.mentorship}
          </a>
        </p>
      ) : null}
      <OpportunityList
        items={items}
        labels={labels}
        language={language}
        empty={board.length === 0 ? labels.empty : t.events.noMatch}
        signedIn={user !== null}
        applied={applied}
      />
      <p>
        <a href="/opportunities/archive">{labels.archiveLink}</a>
      </p>
      <section aria-labelledby="career-guides">
        <h2 id="career-guides">{labels.guides}</h2>
        {guides.length === 0 ? (
          <p className="site-muted">{labels.noGuides}</p>
        ) : (
          <NewsCards items={guides} t={t} />
        )}
      </section>
    </ListPage>
  );
}
