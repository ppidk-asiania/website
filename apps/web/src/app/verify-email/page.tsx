import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-form";
import { authMetadata, Localized } from "@/i18n/localized";
import type { Dictionary } from "@/i18n/dictionaries";
import { verifyEmail } from "@/server/session";

export const generateMetadata = () => authMetadata("verifyTitle");

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Localized
      render={(t, language) => (
        <AuthCard text={t.auth} language={language}>
          <Suspense fallback={<p className="auth-footer">{t.auth.checking}</p>}>
            <Outcome searchParams={searchParams} t={t.auth} />
          </Suspense>
        </AuthCard>
      )}
    />
  );
}

async function Outcome({ searchParams, t }: { searchParams: SearchParams; t: Dictionary["auth"] }) {
  const token = (await searchParams)["token"];
  const verified = typeof token === "string" && token.length <= 1024 && (await verifyEmail(token));
  return (
    <div className="auth-card__head">
      <h1>{verified ? t.confirmed : t.broken}</h1>
      <p>{verified ? t.confirmedText : t.brokenText}</p>
      <p className="auth-footer">
        <Link href="/settings/account">{t.goAccount}</Link>
      </p>
    </div>
  );
}
