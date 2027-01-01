import { Suspense } from "react";
import { AuthCard } from "@/components/auth-form";
import { GuestOnly } from "@/components/guest-only";
import { authMetadata, Localized } from "@/i18n/localized";
import { ForgotPasswordForm } from "./forgot-password-form";

export const generateMetadata = () => authMetadata("resetTitle");

export default function ForgotPasswordPage() {
  const form = <ForgotPasswordForm />;
  return (
    <Localized
      render={(t, language) => (
        <AuthCard
          text={t.auth}
          language={language}
          title={t.auth.resetTitle}
          subtitle={t.auth.resetSubtitle}
        >
          <Suspense fallback={form}>
            <GuestOnly>{form}</GuestOnly>
          </Suspense>
        </AuthCard>
      )}
    />
  );
}
