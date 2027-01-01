import { describe, expect, it, vi } from "vitest";
import { pathAfterSignIn } from "../../apps/web/src/server/after-sign-in";

describe("where a person lands after signing in (GET /settings/start)", () => {
  it("sends a person without a complete profile to the profile first", async () => {
    const complete = vi.fn(() => Promise.resolve(false));
    expect(await pathAfterSignIn({ uid: "new-1" }, complete)).toBe("/settings/profile");
    expect(complete).toHaveBeenCalledWith("new-1");
  });

  it("sends a member with a complete profile to the account", async () => {
    expect(await pathAfterSignIn({ uid: "u-1" }, () => Promise.resolve(true))).toBe(
      "/settings/account",
    );
  });

  it("asks a visitor to sign in and comes back here, without reading any profile", async () => {
    const complete = vi.fn(() => Promise.resolve(true));
    expect(await pathAfterSignIn(null, complete)).toBe("/login?next=%2Fsettings%2Fstart");
    expect(complete).not.toHaveBeenCalled();
  });
});
