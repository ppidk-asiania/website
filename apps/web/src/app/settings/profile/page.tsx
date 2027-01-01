import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { safeReturnUrl, signInUrl } from "@website/auth";
import { isProfileComplete, PRIVACY_POLICY_VERSION } from "@website/domain/members";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { activeChapters } from "@/server/chapters";
import { getAppUrls } from "@/server/env";
import { ownProfile, ownStudentProof } from "@/server/profile-wiring";
import { getSignedInUser } from "@/server/session";
import { SettingsShell } from "../settings-shell";
import { GraduationForm } from "./graduation-form";
import { toFormValues } from "./form-values";
import { ProfileForm } from "./profile-form";
import { StudentProofForm } from "./student-proof-form";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getSignedInUser();
  if (!user) redirect(signInUrl("", "/settings/profile"));
  await connection(); // read per request, never prerendered
  const [profile, proof, chapters, jar, params] = await Promise.all([
    ownProfile().load(user),
    ownStudentProof().summary(user),
    activeChapters(),
    cookies(),
    searchParams,
  ]);
  const language = languageFrom(jar.get(LANG_COOKIE)?.value);
  const d = DICTIONARIES[language];
  const t = d.profile;
  const urls = getAppUrls();
  const allowed = [urls.WEB_URL, urls.ADMIN_URL, urls.STORE_URL].filter(
    (url): url is string => url !== undefined,
  );
  const next = typeof params["next"] === "string" ? safeReturnUrl(params["next"], allowed) : null;
  const chapterChoices = chapters.map((c) => ({ countryCode: c.countryCode, name: c.name }));
  const complete = profile !== null && isProfileComplete(profile);
  return (
    <SettingsShell d={d} tab="profile">
      {!user.emailVerified ? (
        <p role="alert">
          {t.verifyFirst} <a href="/settings/account">{d.account.account}</a>
        </p>
      ) : (
        <>
          {!complete && <p>{t.incomplete}</p>}
          <ProfileForm
            t={t}
            language={language}
            initial={toFormValues(profile)}
            version={profile?.version ?? null}
            policyVersion={PRIVACY_POLICY_VERSION}
            chapters={chapterChoices}
            next={next}
            studyExtra={
              complete &&
              next === null && (
                <>
                  {proof && <StudentProofForm t={t.proof} current={proof} />}
                  <GraduationForm
                    t={t}
                    version={profile.version}
                    graduatedOn={profile.graduation.on}
                  />
                </>
              )
            }
          />
        </>
      )}
    </SettingsShell>
  );
}
