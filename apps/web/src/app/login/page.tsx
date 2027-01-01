import { redirect } from "next/navigation";
import { Suspense } from "react";
import { safeReturnUrl } from "@website/auth";
import { AuthCard } from "@/components/auth-form";
import { authMetadata, Localized } from "@/i18n/localized";
import { getAppUrls } from "@/server/env";
import { getSignedInUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const generateMetadata = () => authMetadata("signIn");

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Localized
      render={(t, language) => (
        <AuthCard text={t.auth} language={language}>
          <Suspense fallback={<LoginForm next={null} />}>
            <LoginWithReturn searchParams={searchParams} />
          </Suspense>
        </AuthCard>
      )}
    />
  );
}

async function LoginWithReturn({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  // A signed-in person goes home; "Sign in again" links (reauth=1) are the one reason to see this page.
  if (query["reauth"] !== "1" && (await getSignedInUser())) redirect("/");
  const next = query["next"];
  if (typeof next !== "string") return <LoginForm next={null} />;
  const urls = getAppUrls();
  const allowed = [urls.WEB_URL, urls.ADMIN_URL, urls.STORE_URL].filter(
    (url): url is string => url !== undefined,
  );
  return <LoginForm next={safeReturnUrl(next, allowed)} />;
}
