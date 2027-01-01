"use server";

import { getAuditContext, getPrincipal } from "@/server/context";
import { refreshPages } from "@/server/refresh";
import { galleryActions } from "@/server/wiring";

export async function saveAlbumAction(input: unknown) {
  const result = await galleryActions().save(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/gallery", ["gallery"]);
  return result;
}

export async function setAlbumPublishedAction(input: unknown) {
  const result = await galleryActions().setPublished(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/gallery", ["gallery"]);
  return result;
}

export async function removeAlbumAction(input: unknown) {
  const result = await galleryActions().remove(getPrincipal, getAuditContext)(input);
  if (result.ok) refreshPages("/gallery", ["gallery"]);
  return result;
}
