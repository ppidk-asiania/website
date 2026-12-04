"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { signUpWithEmail } from "@/lib/auth-client";
import { schemaErrorKey, signUpSchema } from "@/lib/auth-errors";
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

/** `locked` greys out and disables the buttons; `children` sit under them (Get started: the Privacy Policy tick, and no sign-in link). */
export function SignUpForm(props: { locked?: boolean; children?: ReactNode }) {
  const t = useAuthText();
  const { busy, error, run } = useAuthAction(null, "email");
  const [invalid, setInvalid] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <>
      <div
        className={props.locked === undefined ? formClass : `${formClass} story-signup`}
        inert={props.locked}
        data-locked={props.locked || undefined}
      >
        <PasskeyButton />
        <GoogleButton />
        <EmailOption>
          <form
            className={formClass}
            onSubmit={(event) => {
              const parsed = signUpSchema.safeParse(
                formValues(event, "email", "password", "confirm"),
              );
              setInvalid(parsed.success ? "" : t.errors[schemaErrorKey(parsed.error)]);
              if (parsed.success)
                void run(
                  () => signUpWithEmail(parsed.data.email, parsed.data.password),
                  () => setSent(true),
                );
            }}
          >
            <Field label={t.email} name="email" type="email" autoComplete="email" />
            <Field
              label={t.newPasswordHint}
              name="password"
              type="password"
              autoComplete="new-password"
            />
            <Field label={t.confirm} name="confirm" type="password" autoComplete="new-password" />
            <Message text={invalid || error} />
            <Message tone="info" text={sent ? t.checkEmail : ""} />
            <Button busy={busy}>{t.createAccount}</Button>
          </form>
        </EmailOption>
      </div>
      {props.children}
      {props.locked === undefined && (
        <p className="auth-footer">
          {t.haveAccount} <Link href="/login">{t.signIn}</Link>
        </p>
      )}
    </>
  );
}
