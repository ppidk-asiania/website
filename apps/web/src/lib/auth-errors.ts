import { z } from "zod";
import type { Dictionary } from "../i18n/dictionaries";

/** What went wrong, as a key of `auth.errors` in the dictionaries (the words live there, in both languages). */
export type AuthErrorKey = keyof Dictionary["auth"]["errors"];

const KEYS = new Map<string, AuthErrorKey>(
  Object.entries({
    "wrong-credentials": "wrongCredentials",
    "too-many-requests": "tooManyRequests",
    network: "network",
    "google/failed": "googleFailed",
    "reset/expired": "resetExpired",
    NotAllowedError: "cancelled",
    "passkey/failed": "passkeyFailed",
    "passkey/reauthenticate": "passkeyReauthenticate",
  } satisfies Record<string, AuthErrorKey>),
);

export function authErrorKey(error: unknown): AuthErrorKey {
  if (typeof error === "object" && error !== null) {
    const { code, name } = error as { code?: unknown; name?: unknown };
    for (const key of [code, name]) {
      const known = typeof key === "string" ? KEYS.get(key) : undefined;
      if (known !== undefined) return known;
    }
  }
  return "generic";
}

/** The schemas below use an `AuthErrorKey` as their message. */
export function schemaErrorKey(error: z.ZodError): AuthErrorKey {
  return (error.issues[0]?.message ?? "generic") as AuthErrorKey;
}

const newPassword = z.string().min(8, "shortPassword").max(128, "longPassword");

export const signUpSchema = z
  .object({
    email: z.email("invalidEmail"),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });

export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });
