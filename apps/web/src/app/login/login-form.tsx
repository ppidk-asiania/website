"use client";

import Link from "next/link";
import { signInWithEmail } from "@/lib/auth-client";
import {
  Button,
  EmailOption,
  Field,
  formClass,
  formValues,
  GoogleButton,
  Message,
  PasskeyButton,
  useAuthAction,
  useAuthText,
} from "@/components/auth-form";

export function LoginForm({ next }: { next: string | null }) {
  const t = useAuthText();
  const email = useAuthAction(next, "email");
  return (
    <>
      <div className={formClass}>
        <PasskeyButton next={next} />
        <GoogleButton next={next} />
        <EmailOption>
          <form
            className={formClass}
            onSubmit={(event) => {
              const v = formValues(event, "email", "password");
              void email.run(() => signInWithEmail(v["email"] ?? "", v["password"] ?? ""));
            }}
          >
            <Field label={t.email} name="email" type="email" autoComplete="username webauthn" />
            <Field
              label={t.password}
              name="password"
              type="password"
              autoComplete="current-password"
              aside={<Link href="/forgot-password">{t.forgot}</Link>}
            />
            <Message text={email.error} />
            <Button busy={email.busy}>{t.signIn}</Button>
          </form>
        </EmailOption>
      </div>
      <p className="auth-footer">
        {t.noAccount} <Link href="/get-started">{t.getStarted}</Link>
      </p>
    </>
  );
}
