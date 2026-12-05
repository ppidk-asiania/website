"use client";

import Link from "next/link";
import { useState } from "react";
import { sendPasswordReset } from "@/lib/auth-client";
import {
  Button,
  Field,
  formClass,
  formValues,
  Message,
  useAuthAction,
  useAuthText,
} from "@/components/auth-form";

export function ForgotPasswordForm() {
  const t = useAuthText();
  const { busy, error, run } = useAuthAction();
  const [sent, setSent] = useState(false);
  return (
    <form
      className={formClass}
      onSubmit={(event) => {
        const { email } = formValues(event, "email");
        void run(
          () => sendPasswordReset(email ?? ""),
          () => setSent(true),
        );
      }}
    >
      <Field label={t.email} name="email" type="email" autoComplete="email" />
      <Message text={error} />
      <Message tone="info" text={sent ? t.resetSent : ""} />
      <Button busy={busy}>{t.sendReset}</Button>
      <p className="auth-footer">
        <Link href="/login">{t.backToSignIn}</Link>
      </p>
    </form>
  );
}
