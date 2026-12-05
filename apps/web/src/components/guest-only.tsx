import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSignedInUser } from "@/server/session";

/** Sign-up and password-reset pages are for visitors: a signed-in person goes to the home page. */
export async function GuestOnly({ children }: { children: ReactNode }) {
  if (await getSignedInUser()) redirect("/");
  return children;
}
