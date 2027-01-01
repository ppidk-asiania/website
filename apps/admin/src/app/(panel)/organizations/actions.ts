"use server";

import { revalidatePath } from "next/cache";
import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import {
  appointmentActions,
  chapterActions,
  chapterRecords,
  orgDocumentActions,
  orgUnitActions,
  periodActions,
  universityActions,
} from "@/server/wiring";

export async function saveChapterAction(input: unknown) {
  const result = await chapterActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["chapters", "events", "universities"]);
  return result;
}

export async function setChapterActiveAction(input: unknown) {
  const result = await chapterActions().setActive(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["chapters", "events", "universities"]);
  return result;
}

export async function deleteChapterAction(input: unknown) {
  const result = await chapterActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["chapters", "events", "universities"]);
  return result;
}

export async function savePeriodAction(input: unknown) {
  const result = await periodActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits", "sponsors"]);
  return result;
}

export async function activatePeriodAction(input: unknown) {
  const result = await periodActions().activate(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits", "sponsors"]);
  return result;
}

export async function deletePeriodAction(input: unknown) {
  const result = await periodActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits", "sponsors"]);
  return result;
}

export async function saveOrgUnitAction(input: unknown) {
  const result = await orgUnitActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits"]);
  return result;
}

export async function lookupUnitAccountAction(input: unknown) {
  return orgUnitActions().lookup(getPrincipal, getAuditContext)(input);
}

export async function moveOrgUnitAction(input: unknown) {
  const result = await orgUnitActions().move(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits"]);
  return result;
}

export async function deleteOrgUnitAction(input: unknown) {
  const result = await orgUnitActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["orgUnits"]);
  return result;
}

export async function saveAppointmentRolesAction(input: unknown) {
  const result = await appointmentActions().saveRoleMap(getPrincipal, getAuditContext)(input);
  if (result.ok) revalidatePath("/organizations", "layout");
  return result;
}

export async function saveChapterOfficersAction(input: unknown) {
  const result = await chapterRecords().saveOfficers(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["chapters", "events", "universities"]);
  return result;
}

export async function submitChapterReportAction(input: unknown) {
  const result = await chapterRecords().submitReport(getPrincipal, getAuditContext)(input);
  if (result.ok) revalidatePath("/organizations", "layout");
  return result;
}

export async function reviewUniversityAction(input: unknown) {
  const result = await universityActions().review(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["universities"]);
  return result;
}

export async function updateUniversityAction(input: unknown) {
  const result = await universityActions().update(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["universities"]);
  return result;
}

export async function removeUniversityAction(input: unknown) {
  const result = await universityActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["universities"]);
  return result;
}

export async function addUniversityAction(input: unknown) {
  const result = await universityActions().add(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["universities"]);
  return result;
}

export async function saveOrgDocumentAction(input: unknown) {
  const result = await orgDocumentActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["org-documents"]);
  return result;
}

export async function deleteOrgDocumentAction(input: unknown) {
  const result = await orgDocumentActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/organizations", ["org-documents"]);
  return result;
}
