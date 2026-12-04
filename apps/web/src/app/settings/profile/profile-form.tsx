"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EDUCATION_LEVELS, GENDERS, INDONESIA_PROVINCES } from "@website/domain/members";
import { Select } from "@website/ui";
import type { Dictionary, Language } from "@/i18n/dictionaries";
import { countryName } from "@/lib/country-names";
import { clearDraft, loadDraft } from "@/lib/signup-draft";
import { saveProfileAction } from "./actions";
import { CampusPicker } from "./campus-picker";
import { fromValues, toInput, type Flat, type ProfileFormValues } from "./profile-flat";
import { loadCities, loadCountries, loadProvinces, useChoices } from "./use-choices";

export type { ProfileFormValues };

type Text = Dictionary["profile"];
export function ProfileForm(props: {
  t: Text;
  language: Language;
  initial: ProfileFormValues | null;
  version: number | null;
  policyVersion: string;
  chapters: { countryCode: string; name: string }[];
  next: string | null;
  /** Rows added to the end of the Studies card (proof upload, graduation). */
  studyExtra?: ReactNode;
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

  /** Saves `values`; true when the server accepted them. */
  const send = async (
    values: Flat,
    consent: { privacyPolicyVersion: string; accepted: boolean },
    baseVersion: number | null,
  ): Promise<boolean> => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await saveProfileAction({
        version: baseVersion,
        profile: { ...toInput(values), consent },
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
        return true;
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
    return false;
  };
  const save = () =>
    send(form, { privacyPolicyVersion: props.policyVersion, accepted: agreed }, version);

  // A new member: the answers of the Get Started story, kept in this browser, become the profile (once).
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    const draft = loadDraft();
    if (!draft) return;
    if (props.version !== null) return clearDraft(); // already a member: the draft is stale
    const values = { ...fromValues(null), ...draft.form };
    setForm(values);
    if (!draft.accepted || draft.policyVersion !== props.policyVersion) return; // they agree here
    setAgreed(true);
    void send(values, { privacyPolicyVersion: draft.policyVersion, accepted: true }, null).then(
      (saved) => saved && clearDraft(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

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
          {props.studyExtra}
        </>,
      )}
      {card(
        t.abroad,
        [field("addressAbroad")],
        <>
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
        </>,
      )}
      {card(
        t.indonesia,
        [field("addressIndonesia")],
        <>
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
        [field("emergencyContact")],
        <>
          {input("emergency.name", t.emergencyName, "text", false)}
          {input("emergency.phone", t.emergencyPhone, "tel")}
          {input("emergency.relationship", t.emergencyRelationship, "text", false)}
        </>,
      )}
      {card(
        t.timezone,
        [field("timezone")],
        <>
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
      <label className="site-profile-consent">
        <input
          type="checkbox"
          checked={agreed}
          required
          onChange={(e) => setAgreed(e.target.checked)}
        />
        <span>
          {t.consent}{" "}
          <a href="/privacy" target="_blank" rel="noopener">
            {t.consentLink}
          </a>{" "}
          ({props.policyVersion})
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
          {busy ? t.saving : t.save}
        </button>
      </div>
    </form>
  );
}
