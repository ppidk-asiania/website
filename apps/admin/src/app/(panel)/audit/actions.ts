"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { WEB_CACHE_TAGS } from "@website/security";
import { refreshPages } from "@/server/refresh";
import { auditLogActions } from "@/server/wiring";

export async function revertAction(input: unknown) {
  const result = await auditLogActions().revert(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/audit", WEB_CACHE_TAGS);
  return result;
}
