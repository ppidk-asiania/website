import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { deviceLabel, hasTwoSignInMethods, signInUrl } from "@website/auth";
import { isProfileComplete } from "@website/domain/members";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { ownSignInMethods } from "@/server/passkeys";
import { ownProfile } from "@/server/profile-wiring";
import { getSignedInUser } from "@/server/session";
import { ownAccount } from "@/server/own-account-wiring";
import { SettingsShell } from "../settings-shell";
import { AccountPanel } from "./account-panel";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export const instant = false;

export default async function AccountPage() {
  const user = await getSignedInUser();
  if (!user) redirect(signInUrl("", "/settings/account"));
  const [methods, overview, jar, request, profile] = await Promise.all([
    ownSignInMethods(user.uid),
    ownAccount().overview(user),
    cookies(),
    headers(),
    ownProfile().load(user),
  ]);
  const language = languageFrom(jar.get(LANG_COOKIE)?.value);
  const dictionary = DICTIONARIES[language];
  const a = dictionary.settingsAccount;
  const p = dictionary.profile;
  return (
    <SettingsShell d={dictionary} tab="account">
      {isProfileComplete(profile) ? null : (
        <p>
          <a href="/settings/profile">{p.linkLabel}</a> — {p.incomplete}
        </p>
      )}
      <AccountPanel
        t={a}
        language={language}
        overview={overview}
        deviceGuess={deviceLabel(request.get("user-agent"))}
        methodsNote={hasTwoSignInMethods(methods) ? a.twoMethods : null}
        hasProfile={profile !== null}
        whatsappNumber={profile?.whatsappNumber ?? null}
        whatsappVerified={Boolean(profile?.whatsappVerifiedAt)}
      />
    </SettingsShell>
  );
}
