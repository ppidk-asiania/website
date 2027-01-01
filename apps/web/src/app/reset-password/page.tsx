import { Suspense } from "react";
import { AuthCard } from "@/components/auth-form";
import { authMetadata, Localized } from "@/i18n/localized";
import { ResetPasswordForm } from "./reset-password-form";

export const generateMetadata = () => authMetadata("newTitle");

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Localized
      render={(t, language) => (
        <AuthCard
          text={t.auth}
          language={language}
          title={t.auth.newTitle}
          subtitle={t.auth.newSubtitle}
        >
          <Suspense fallback={<ResetPasswordForm token="" />}>
            <WithToken searchParams={searchParams} />
          </Suspense>
        </AuthCard>
      )}
    />
  );
}

async function WithToken({ searchParams }: { searchParams: SearchParams }) {
  const token = (await searchParams)["token"];
  return <ResetPasswordForm token={typeof token === "string" ? token : ""} />;
}
