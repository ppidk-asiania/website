"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  EDUCATION_LEVELS,
  GENDERS,
  INDONESIA_PROVINCES,
  type MemberProfileInput,
} from "@website/domain/members";
import { Select } from "@website/ui";
import { FieldIcon } from "@/components/site-field-icon";
import type { Dictionary, Language } from "@/i18n/dictionaries";
import { countryName } from "@/lib/country-names";
import {
  cityChoicesAction,
  countryChoicesAction,
  provinceChoicesAction,
  saveProfileAction,
} from "./actions";
import { CampusPicker } from "./campus-picker";

export type ProfileFormValues = Omit<MemberProfileInput, "consent">;

type Text = Dictionary["profile"];
type Flat = Record<string, string>;

function toInput(f: Flat): Record<string, unknown> {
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
    whatsappNumber: f["whatsappNumber"],
    emergencyContact: {
      phone: f["emergency.phone"],
      name: optional(f["emergency.name"]),
      relationship: optional(f["emergency.relationship"]),
    },
    timezone: f["timezone"],
  };
}

type StoredValues = { [K in keyof ProfileFormValues]?: ProfileFormValues[K] | null };

function fromValues(v: StoredValues | null): Flat {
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
    whatsappNumber: v?.whatsappNumber ?? "",
    "emergency.phone": v?.emergencyContact?.phone ?? "",
    "emergency.name": v?.emergencyContact?.name ?? "",
    "emergency.relationship": v?.emergencyContact?.relationship ?? "",
    timezone: v?.timezone ?? zone,
  };
}

/** The list for `key`, or null while it loads (a stale answer for an older key is dropped). */
function useChoices(key: string, load: (key: string) => Promise<string[]>): string[] | null {
  const [loaded, setLoaded] = useState<{ key: string; list: string[] } | null>(null);
  useEffect(() => {
    let current = true;
    void load(key).then((list) => {
      if (current) setLoaded({ key, list });
    });
    return () => {
      current = false;
    };
  }, [key, load]);
  return loaded?.key === key ? loaded.list : null;
}

const loadCountries = () => countryChoicesAction();
const loadProvinces = (country: string) =>
  country ? provinceChoicesAction(country) : Promise.resolve([]);
// key = "<country code>|<province>"
const loadCities = (key: string) =>
  key.length > 3 ? cityChoicesAction(key.slice(0, 2), key.slice(3)) : Promise.resolve([]);

export function ProfileForm(props: {
  t: Text;
  language: Language;
  initial: ProfileFormValues | null;
  version: number | null;
  policyVersion: string;
  chapters: { countryCode: string; name: string }[];
  next: string | null;
}) {
  const { t } = props;
  const router = useRouter();
  const [form, setForm] = useState<Flat>(() => fromValues(props.initial));
  const [version, setVersion] = useState(props.version);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: "error" | "info" } | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const regencies =
    INDONESIA_PROVINCES.find((p) => p.name === form["id.province"])?.regencies ?? [];
  const abroadCountry = form["abroad.countryCode"] ?? "";
  const abroadProvince = form["abroad.stateOrProvince"] ?? "";
  const countries = useChoices("", loadCountries);
  const abroadProvinces = useChoices(abroadCountry, loadProvinces);
  const abroadCities = useChoices(`${abroadCountry}|${abroadProvince}`, loadCities);

  /** One row of a card: the label on the left, the control on the right. */
  const row = (key: string, label: string, control: ReactNode) => (
    <div className="site-profile-row" key={key}>
      <label htmlFor={`profile-${key}`}>{label}</label>
      {control}
    </div>
  );
  const input = (key: string, label: string, type = "text", required = true) =>
    row(
      key,
      label,
      <input
        id={`profile-${key}`}
        className="ui-input"
        type={type}
        value={form[key] ?? ""}
        required={required}
        onChange={(e) => set(key, e.target.value)}
      />,
    );
  /** A paragraph field the member can drag larger. */
  const area = (key: string, label: string) =>
    row(
      key,
      label,
      <textarea
        id={`profile-${key}`}
        className="ui-input site-profile-area"
        rows={3}
        maxLength={500}
        value={form[key] ?? ""}
        required
        onChange={(e) => set(key, e.target.value)}
      />,
    );
  const select = (
    key: string,
    label: string,
    options: readonly (readonly [string, string])[],
    onChange?: (value: string) => void,
  ) =>
    row(
      key,
      label,
      <Select
        id={`profile-${key}`}
        className="ui-input"
        searchLabel={t.search}
        emptyLabel={t.noMatches}
        value={form[key] ?? ""}
        required
        onChange={(e) => (onChange ?? ((value: string) => set(key, value)))(e.target.value)}
      >
        <option value="">{t.choose}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>,
    );
  /** A province or city list; typed by hand when the country has no list for it. */
  const place = (
    key: string,
    label: string,
    list: string[] | null,
    onChange?: (value: string) => void,
  ) =>
    list !== null && list.length === 0
      ? input(key, label)
      : select(
          key,
          label,
          (list ?? []).map((name) => [name, name] as const),
          onChange,
        );
  const card = (title: string, errors: (string | undefined)[], children: ReactNode) => (
    <fieldset className="site-profile-section">
      <legend>{title}</legend>
      {children}
      {errors.map(
        (error) =>
          error && (
            <p key={error} role="alert" className="ui-message">
              {error}
            </p>
          ),
      )}
    </fieldset>
  );

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await saveProfileAction({
        version,
        profile: {
          ...toInput(form),
          consent: { privacyPolicyVersion: props.policyVersion, accepted: agreed },
        },
      });
      if (result.ok) {
        setVersion(result.version);
        setFields({});
        setMessage({ text: t.saved, tone: "info" });
        router.refresh();
        if (props.next) {
          if (props.next.startsWith("/")) router.push(props.next);
          else window.location.assign(props.next);
        }
        return;
      }
      setFields(result.fields ?? {});
      const text = {
        invalid: t.invalid,
        consent: t.consentChanged,
        conflict: t.conflict,
        signin: t.signin,
        verify: t.verifyFirst,
      }[result.error];
      setMessage({ text, tone: "error" });
    } catch {
      setMessage({ text: t.failed, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof ProfileFormValues) => fields[key];
  const countryOptions = (countries ?? [])
    .map((code) => [code, countryName(code, props.language)] as const)
    .sort((a, b) => a[1].localeCompare(b[1], props.language));
  return (
    <form
      className="ui-form site-profile-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {card(
        t.personal,
        [field("fullName") ?? field("gender") ?? field("dateOfBirth")],
        <>
          {input("fullName", t.fullName)}
          {select(
            "gender",
            t.gender,
            GENDERS.map((g) => [g, t.genders[g]] as const),
          )}
          {input("dateOfBirth", t.dateOfBirth, "date")}
        </>,
      )}
      {card(
        t.study,
        [
          field("ppiCountry") ??
            field("educationLevel") ??
            field("majors") ??
            field("yearOfEntry") ??
            field("estimatedGraduationYear"),
        ],
        <>
          {props.chapters.length > 0
            ? select(
                "ppiCountry",
                t.ppiCountry,
                props.chapters.map((c) => [c.countryCode, c.name] as const),
              )
            : input("ppiCountry", t.ppiCountry)}
          <CampusPicker
            t={t}
            countryCode={form["ppiCountry"] ?? ""}
            value={{ id: form["universityId"] || null, name: form["university"] ?? "" }}
            onChange={({ id, name }) =>
              setForm((f) => ({ ...f, universityId: id ?? "", university: name }))
            }
            error={fields["universityId"] ?? fields["university"]}
          />
          {select(
            "educationLevel",
            t.educationLevel,
            EDUCATION_LEVELS.map((l) => [l, t.levels[l]] as const),
          )}
          {input("major1", t.majors)}
          {input("yearOfEntry", t.yearOfEntry, "number")}
          {input("estimatedGraduationYear", t.graduationYear, "number")}
        </>,
      )}
      {card(
        t.address,
        [field("addressAbroad"), field("addressIndonesia")],
        <>
          <h3 className="site-profile-subtitle">{t.abroad}</h3>
          {select("abroad.countryCode", t.countryCode, countryOptions, (value) =>
            setForm((f) => ({
              ...f,
              "abroad.countryCode": value,
              "abroad.stateOrProvince": "",
              "abroad.city": "",
            })),
          )}
          {place("abroad.stateOrProvince", t.stateOrProvince, abroadProvinces, (value) =>
            setForm((f) => ({ ...f, "abroad.stateOrProvince": value, "abroad.city": "" })),
          )}
          {place("abroad.city", t.city, abroadCities)}
          {area("abroad.line1", t.line1)}
          <h3 className="site-profile-subtitle">{t.indonesia}</h3>
          {select(
            "id.province",
            t.province,
            INDONESIA_PROVINCES.map((p) => [p.name, p.name] as const),
            (value) => setForm((f) => ({ ...f, "id.province": value, "id.city": "" })),
          )}
          {select(
            "id.city",
            t.regency,
            regencies.map((r) => [r, r] as const),
          )}
          {area("id.line1", t.line1)}
        </>,
      )}
      {card(
        t.contact,
        [field("whatsappNumber") ?? field("emergencyContact") ?? field("timezone")],
        <>
          {input("whatsappNumber", t.whatsapp, "tel")}
          {input("emergency.phone", t.emergencyPhone, "tel")}
          {input("emergency.name", t.emergencyName, "text", false)}
          {input("emergency.relationship", t.emergencyRelationship, "text", false)}
          {select(
            "timezone",
            t.timezone,
            // the saved zone may be an alias the list leaves out ("UTC", "Asia/Calcutta")
            [...new Set([form["timezone"] ?? "", ...Intl.supportedValuesOf("timeZone")])]
              .filter(Boolean)
              .map((zone) => [zone, zone] as const),
          )}
        </>,
      )}
      <label className="ui-field">
        <span>
          <input
            type="checkbox"
            checked={agreed}
            required
            onChange={(e) => setAgreed(e.target.checked)}
          />{" "}
          <a href="/privacy">{t.consent}</a> ({props.policyVersion})
        </span>
      </label>
      {message && (
        <p
          role={message.tone === "info" ? "status" : "alert"}
          className="ui-message"
          data-tone={message.tone}
        >
          {message.text}
        </p>
      )}
      <div className="site-settings-actions">
        <button className="site-settings-button" type="submit" disabled={busy}>
          <FieldIcon name="save" className="site-settings-icon" />
          {busy ? t.saving : t.save}
        </button>
      </div>
    </form>
  );
}
