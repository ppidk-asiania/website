"use server";

import { z } from "zod";
import { cities, countryCodes, provinces } from "@/server/locations";
import { campusChoices, ownProfile, universityPicker, whatsappLink } from "@/server/profile-wiring";
import { getSignedInUser } from "@/server/session";

export async function saveProfileAction(input: unknown) {
  return ownProfile().save(await getSignedInUser(), input);
}

const CountryCode = z.string().regex(/^[A-Z]{2}$/);

export async function campusChoicesAction(countryCode: unknown) {
  const parsed = CountryCode.safeParse(countryCode);
  return parsed.success ? campusChoices(await getSignedInUser(), parsed.data) : [];
}

// The address lists are public data, but only signed-in members use the form.
export async function countryChoicesAction() {
  return (await getSignedInUser()) ? countryCodes() : [];
}

export async function provinceChoicesAction(countryCode: unknown) {
  const parsed = CountryCode.safeParse(countryCode);
  return parsed.success && (await getSignedInUser()) ? provinces(parsed.data) : [];
}

export async function cityChoicesAction(countryCode: unknown, province: unknown) {
  const parsed = z.tuple([CountryCode, z.string().max(100)]).safeParse([countryCode, province]);
  return parsed.success && (await getSignedInUser()) ? cities(...parsed.data) : [];
}

export async function proposeCampusAction(input: unknown) {
  return universityPicker().propose(await getSignedInUser(), input);
}

export async function setGraduationAction(input: unknown) {
  return ownProfile().setGraduation(await getSignedInUser(), input);
}

export async function linkWhatsappAction() {
  return whatsappLink().issue(await getSignedInUser());
}
