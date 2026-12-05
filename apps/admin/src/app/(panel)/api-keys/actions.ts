"use server";

import { revalidatePath } from "next/cache";
import { getAuditContext, getPrincipal } from "@/server/context";
import { apiKeyActions } from "@/server/wiring";

export async function createApiKeyAction(input: unknown) {
  const result = await apiKeyActions().create(getPrincipal, getAuditContext)(input);
  if (result.ok) revalidatePath("/api-keys");
  return result;
}

export async function revokeApiKeyAction(input: unknown) {
  const result = await apiKeyActions().revoke(getPrincipal, getAuditContext)(input);
  if (result.ok) revalidatePath("/api-keys");
  return result;
}
