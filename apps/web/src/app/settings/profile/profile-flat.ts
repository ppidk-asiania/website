import type { MemberProfileInput } from "@website/domain/members";

export type ProfileFormValues = Omit<MemberProfileInput, "consent">;

/** The profile as the form (and the Get Started draft) keeps it: one string per field. */
export type Flat = Record<string, string>;

export function toInput(f: Flat): Record<string, unknown> {
  const optional = (value: string | undefined) => (value?.trim() ? value : undefined);
  return {
    fullName: f["fullName"],
    gender: f["gender"],
    dateOfBirth: f["dateOfBirth"],
    ppiCountry: f["ppiCountry"],
    university: f["university"],
    universityId: f["universityId"] || null,
    educationLevel: f["educationLevel"],
    majors: [f["major1"]],
    yearOfEntry: Number(f["yearOfEntry"]),
    estimatedGraduationYear: Number(f["estimatedGraduationYear"]),
    addressAbroad: {
      line1: f["abroad.line1"],
      city: f["abroad.city"],
      stateOrProvince: f["abroad.stateOrProvince"],
      countryCode: f["abroad.countryCode"],
    },
    addressIndonesia: {
      line1: f["id.line1"],
      city: f["id.city"],
      province: f["id.province"],
    },
    emergencyContact: {
      phone: f["emergency.phone"],
      name: optional(f["emergency.name"]),
      relationship: optional(f["emergency.relationship"]),
    },
    timezone: f["timezone"],
  };
}

export type StoredValues = { [K in keyof ProfileFormValues]?: ProfileFormValues[K] | null };

export function fromValues(v: StoredValues | null): Flat {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    fullName: v?.fullName ?? "",
    gender: v?.gender ?? "",
    dateOfBirth: v?.dateOfBirth ?? "",
    ppiCountry: v?.ppiCountry ?? "",
    university: v?.university ?? "",
    universityId: v?.universityId ?? "",
    educationLevel: v?.educationLevel ?? "",
    major1: v?.majors?.[0] ?? "",
    yearOfEntry: v?.yearOfEntry ? String(v.yearOfEntry) : "",
    estimatedGraduationYear: v?.estimatedGraduationYear ? String(v.estimatedGraduationYear) : "",
    "abroad.line1": v?.addressAbroad?.line1 ?? "",
    "abroad.city": v?.addressAbroad?.city ?? "",
    "abroad.stateOrProvince": v?.addressAbroad?.stateOrProvince ?? "",
    "abroad.countryCode": v?.addressAbroad?.countryCode ?? "",
    "id.line1": v?.addressIndonesia?.line1 ?? "",
    "id.city": v?.addressIndonesia?.city ?? "",
    "id.province": v?.addressIndonesia?.province ?? "",
    "emergency.phone": v?.emergencyContact?.phone ?? "",
    "emergency.name": v?.emergencyContact?.name ?? "",
    "emergency.relationship": v?.emergencyContact?.relationship ?? "",
    timezone: v?.timezone ?? zone,
  };
}
