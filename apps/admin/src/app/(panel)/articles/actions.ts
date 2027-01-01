"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { newsActions } from "@/server/wiring";

export async function saveNewsAction(input: unknown) {
  const result = await newsActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/articles", ["news"]);
  return result;
}

export async function setNewsPublishedAction(input: unknown) {
  const result = await newsActions().setPublished(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/articles", ["news"]);
  return result;
}

export async function removeNewsAction(input: unknown) {
  const result = await newsActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/articles", ["news"]);
  return result;
}
