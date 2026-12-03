"use client";

import Link from "next/link";
import { useState } from "react";
import { signUpWithEmail } from "@/lib/auth-client";
import { signUpSchema } from "@/lib/auth-errors";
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
} from "@/components/auth-form";

export function SignUpForm() {
  const { busy, error, run } = useAuthAction(null, "email");
  const [invalid, setInvalid] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <>
      <div className={formClass}>
        <PasskeyButton />
        <GoogleButton />
        <EmailOption>
          <form
            className={formClass}
            onSubmit={(event) => {
              const parsed = signUpSchema.safeParse(
                formValues(event, "email", "password", "confirm"),
              );
              setInvalid(parsed.success ? "" : (parsed.error.issues[0]?.message ?? ""));
              if (parsed.success)
                void run(
                  () => signUpWithEmail(parsed.data.email, parsed.data.password),
                  () => setSent(true),
                );
            }}
          >
            <Field label="Email" name="email" type="email" autoComplete="email" />
            <Field
              label="Password (at least 8 characters)"
              name="password"
              type="password"
              autoComplete="new-password"
            />
            <Field
              label="Confirm password"
              name="confirm"
              type="password"
              autoComplete="new-password"
            />
            <Message text={invalid || error} />
            <Message
              tone="info"
              text={
                sent
                  ? "Check your email: open the link we sent to confirm your address, then sign in. If you already had an account, the email has a link to set a new password instead."
                  : ""
              }
            />
            <Button busy={busy}>Create account</Button>
          </form>
        </EmailOption>
      </div>
      <p className="auth-footer">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </>
  );
}
