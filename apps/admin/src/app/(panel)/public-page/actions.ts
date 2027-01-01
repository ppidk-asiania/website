"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { publicPageActions } from "@/server/wiring";

export async function saveWelcomeAction(input: unknown) {
  const result = await publicPageActions().saveWelcome(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/public-page", ["welcome"]);
  return result;
}
