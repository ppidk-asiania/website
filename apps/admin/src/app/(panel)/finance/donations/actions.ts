"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { donationActions } from "@/server/wiring";

const refreshed = <T extends { ok: boolean }>(result: T): T => {
  if (result.ok) refreshPages("/finance/donations", ["supporters"]);
  return result;
};

export async function saveDonationChannelAction(input: unknown) {
  return refreshed(await donationActions().saveChannel(getPrincipal, getAuditContext)(input));
}

export async function verifyDonationAction(input: unknown) {
  return refreshed(await donationActions().verify(getPrincipal, getAuditContext)(input));
}

export async function rejectDonationAction(input: unknown) {
  return refreshed(await donationActions().reject(getPrincipal, getAuditContext)(input));
}
