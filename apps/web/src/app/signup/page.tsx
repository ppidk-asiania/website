import { Suspense } from "react";
import { AuthCard } from "@/components/auth-form";
import { GuestOnly } from "@/components/guest-only";
import { authMetadata, Localized } from "@/i18n/localized";
import { SignUpForm } from "./signup-form";

export const generateMetadata = () => authMetadata("createAccount");

export default function SignUpPage() {
  const form = <SignUpForm />;
  return (
    <Localized
      render={(t, language) => (
        <AuthCard text={t.auth} language={language}>
          <Suspense fallback={form}>
            <GuestOnly>{form}</GuestOnly>
          </Suspense>
        </AuthCard>
      )}
    />
  );
}
