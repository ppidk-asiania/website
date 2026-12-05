import { cookies } from "next/headers";
import { groupOrgDocuments } from "@website/domain/organizations";
import { PageHero } from "@/components/page-hero";
import { ListPage } from "@/components/list-filters";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { publicOrgDocuments } from "@/server/org-documents";
import { pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("documents");
export const instant = false;

export default async function DocumentsPage() {
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const dictionary = DICTIONARIES[language];
  const t = dictionary.documents;
  const groups = groupOrgDocuments(await publicOrgDocuments());
  const day = (date: string) =>
    new Intl.DateTimeFormat(language === "en" ? "en-GB" : "id-ID", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));
  const label = (d: { versionLabel: string; date: string }) =>
    d.versionLabel ? `${d.versionLabel} · ${day(d.date)}` : day(d.date);

  return (
    <ListPage hero={<PageHero title={t.title} cue={dictionary.about.scrollCue} />}>
      {groups.size === 0 ? <p className="site-muted">{t.empty}</p> : null}
      <ul className="site-cards">
        {[...groups].flatMap(([type, series]) =>
          series.map((s) => (
            <li key={s.title} className="site-card">
              <p className="site-card__type">{t.types[type]}</p>
              <h3 className="site-card__title">
                <a href={s.latest.href} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              </h3>
              <p className="site-card__meta">{label(s.latest)}</p>
              {s.older.length > 0 ? (
                <details className="site-muted">
                  <summary>{t.older}</summary>
                  <ul>
                    {s.older.map((d) => (
                      <li key={d.id}>
                        <a href={d.href} target="_blank" rel="noopener noreferrer">
                          {label(d)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          )),
        )}
      </ul>
    </ListPage>
  );
}
