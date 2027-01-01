"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { sponsorActions } from "@/server/wiring";

export async function saveSponsorAction(input: unknown) {
  const result = await sponsorActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/sponsors", ["sponsors"]);
  return result;
}

export async function deleteSponsorAction(input: unknown) {
  const result = await sponsorActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/sponsors", ["sponsors"]);
  return result;
}
