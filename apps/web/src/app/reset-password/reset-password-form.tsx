"use client";

import Link from "next/link";
import { useState } from "react";
import { resetPassword } from "@/lib/auth-client";
import { newPasswordSchema, schemaErrorKey } from "@/lib/auth-errors";
import {
  Button,
  Field,
  formClass,
  formValues,
  Message,
  useAuthAction,
  useAuthText,
} from "@/components/auth-form";

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useAuthText();
  const { busy, error, run } = useAuthAction(null, "email");
  const [invalid, setInvalid] = useState("");
  if (!token) {
    return (
      <p className="auth-footer">
        {t.incomplete} <Link href="/forgot-password">{t.askNew}</Link>
      </p>
    );
  }
  return (
    <form
      className={formClass}
      onSubmit={(event) => {
        const parsed = newPasswordSchema.safeParse(formValues(event, "password", "confirm"));
        setInvalid(parsed.success ? "" : t.errors[schemaErrorKey(parsed.error)]);
        if (parsed.success) void run(() => resetPassword(token, parsed.data.password));
      }}
    >
      <Field
        label={t.resetPasswordHint}
        name="password"
        type="password"
        autoComplete="new-password"
      />
      <Field label={t.confirm} name="confirm" type="password" autoComplete="new-password" />
      <Message text={invalid || error} />
      <Button busy={busy}>{t.saveSignIn}</Button>
      <p className="auth-footer">
        <Link href="/forgot-password">{t.askNewLink}</Link>
      </p>
    </form>
  );
}
