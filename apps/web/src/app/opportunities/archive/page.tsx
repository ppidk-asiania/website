import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { pageMetadata } from "@/i18n/localized";
import { opportunitiesFor } from "@/server/opportunities";
import { OpportunityList } from "../opportunity-list";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("opportunitiesArchive");
export const instant = false;

export default async function OpportunityArchivePage() {
  const language = languageFrom((await cookies()).get(LANG_COOKIE)?.value);
  const labels = DICTIONARIES[language].opportunities;
  return (
    <main className="ui-shell">
      <h1 className="ui-shell-title">{labels.archiveTitle}</h1>
      <OpportunityList
        items={await opportunitiesFor("archive")}
        labels={labels}
        language={language}
        empty={labels.emptyArchive}
      />
      <p>
        <a href="/opportunities">{labels.boardLink}</a>
      </p>
    </main>
  );
}
