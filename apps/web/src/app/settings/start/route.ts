import { redirect } from "next/navigation";
import { pathAfterSignIn } from "@/server/after-sign-in";
import { hasCompleteProfile } from "@/server/profile-wiring";
import { getSignedInUser } from "@/server/session";

/** The sign-in forms and the e-mail confirmation page send people here when there is no page to return to. */
export async function GET() {
  redirect(await pathAfterSignIn(await getSignedInUser(), hasCompleteProfile));
}
