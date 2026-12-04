import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  authErrorKey,
  newPasswordSchema,
  schemaErrorKey,
  signUpSchema,
} from "../../apps/web/src/lib/auth-errors";

// The words live in the dictionaries (both languages); these functions only pick which one to show.
describe("sign-in error keys (no account enumeration, no internal details)", () => {
  it("gives one key for unknown email and wrong password (the server answers 401 to both)", () => {
    expect(authErrorKey({ code: "wrong-credentials" })).toBe("wrongCredentials");
  });

  it("names actionable cases and hides everything else", () => {
    expect(authErrorKey({ code: "too-many-requests" })).toBe("tooManyRequests");
    expect(authErrorKey({ code: "network" })).toBe("network");
    expect(authErrorKey({ code: "google/failed" })).toBe("googleFailed");
    expect(authErrorKey({ code: "reset/expired" })).toBe("resetExpired");
    expect(authErrorKey({ name: "NotAllowedError" })).toBe("cancelled");
    expect(authErrorKey({ code: "passkey/failed" })).toBe("passkeyFailed");
    expect(authErrorKey({ code: "passkey/reauthenticate" })).toBe("passkeyReauthenticate");
    expect(authErrorKey(new Error("internal: projects/123 quota"))).toBe("generic");
    expect(authErrorKey("x")).toBe("generic");
  });
});

describe("sign-up form validation", () => {
  it("requires a valid email, 8+ character password and matching confirmation", () => {
    const ok = { email: "a@b.org", password: "longenough1", confirm: "longenough1" };
    expect(signUpSchema.safeParse(ok).success).toBe(true);
    expect(signUpSchema.safeParse({ ...ok, email: "nope" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, password: "short", confirm: "short" }).success).toBe(
      false,
    );
    expect(signUpSchema.safeParse({ ...ok, confirm: "different1" }).success).toBe(false);
  });

  it("checks a new password (reset) the same way", () => {
    expect(
      newPasswordSchema.safeParse({ password: "longenough1", confirm: "longenough1" }).success,
    ).toBe(true);
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(
      false,
    );
    expect(newPasswordSchema.safeParse({ password: "longenough1", confirm: "x" }).success).toBe(
      false,
    );
  });

  it("reports which rule failed, as a dictionary key", () => {
    const ok = { email: "a@b.org", password: "longenough1", confirm: "longenough1" };
    const key = (value: object) => {
      const parsed = signUpSchema.safeParse(value);
      return parsed.success ? null : schemaErrorKey(parsed.error);
    };
    expect(key({ ...ok, email: "nope" })).toBe("invalidEmail");
    expect(key({ ...ok, password: "short", confirm: "short" })).toBe("shortPassword");
    expect(key({ ...ok, confirm: "different1" })).toBe("mismatch");
    expect(schemaErrorKey(new z.ZodError([]))).toBe("generic");
  });
});
