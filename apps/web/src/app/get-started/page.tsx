import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PRIVACY_POLICY_VERSION } from "@website/domain/members";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { activeChapters } from "@/server/chapters";
import { getSignedInUser } from "@/server/session";
import { Story } from "./story";

export const metadata: Metadata = { title: "Get started", robots: { index: false } };

export const instant = false;

export default async function GetStartedPage() {
  await connection(); // read per request, never prerendered
  if (await getSignedInUser()) redirect("/"); // the story is for visitors
  const [chapters, jar] = await Promise.all([activeChapters(), cookies()]);
  const language = languageFrom(jar.get(LANG_COOKIE)?.value);
  return (
    <main className="story-page">
      <Story
        t={DICTIONARIES[language].profile}
        auth={DICTIONARIES[language].auth}
        language={language}
        policyVersion={PRIVACY_POLICY_VERSION}
        chapters={chapters.map((c) => ({ countryCode: c.countryCode, name: c.name }))}
      />
    </main>
  );
}
