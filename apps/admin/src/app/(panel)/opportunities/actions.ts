"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { opportunityActions, opportunityApplicationActions } from "@/server/wiring";

type Name = "create" | "update" | "setStatus" | "remove";

/** Every change of a posting refreshes the admin list and the public board. */
async function run(name: Name, input: unknown) {
  const result = await opportunityActions()[name](getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/opportunities", ["opportunities"]);
  return result;
}

export const createOpportunityAction = async (input: unknown) => run("create", input);
export const updateOpportunityAction = async (input: unknown) => run("update", input);
export const setOpportunityStatusAction = async (input: unknown) => run("setStatus", input);
export const deleteOpportunityAction = async (input: unknown) => run("remove", input);

export async function setMentorshipFormAction(input: unknown) {
  const result = await opportunityActions().setMentorshipForm(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/opportunities", ["opportunities"]);
  return result;
}

export async function reviewApplicationAction(input: unknown) {
  const result = await opportunityApplicationActions().review(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/opportunities", ["opportunities"]);
  return result;
}

export async function deleteApplicationAction(input: unknown) {
  const result = await opportunityApplicationActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/opportunities", ["opportunities"]);
  return result;
}
