import "server-only";
import { signInUrl } from "@website/auth";

/** Where a sign-in without a page to return to ends: the profile until it is complete, then the account. */
export async function pathAfterSignIn(
  user: { readonly uid: string } | null,
  profileComplete: (uid: string) => Promise<boolean>,
): Promise<string> {
  if (!user) return signInUrl("", "/settings/start");
  return (await profileComplete(user.uid)) ? "/settings/account" : "/settings/profile";
}
