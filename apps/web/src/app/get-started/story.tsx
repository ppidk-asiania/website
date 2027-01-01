"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  EDUCATION_LEVELS,
  GENDERS,
  INDONESIA_PROVINCES,
  PhoneE164Schema,
} from "@website/domain/members";
import { SignUpForm } from "@/app/signup/signup-form";
import { AuthArt, AuthTextContext } from "@/components/auth-form";
import { LanguageSwitch } from "@/components/language-switch";
import { CampusPicker } from "@/app/settings/profile/campus-picker";
import { fromValues, type Flat } from "@/app/settings/profile/profile-flat";
import {
  loadCities,
  loadCountries,
  loadProvinces,
  useChoices,
} from "@/app/settings/profile/use-choices";
import type { Dictionary, Language } from "@/i18n/dictionaries";
import { countryName } from "@/lib/country-names";
import { clearDraft, loadDraft, saveDraft, type Draft } from "@/lib/signup-draft";
import { zoneOf } from "@/lib/city-zone";
import { islandOf, type Island } from "@/lib/indonesia-islands";
import { RegencyMap } from "./regency-map";
import { Ask, Cards, Flag, Pick, Place, type Profile } from "./story-parts";

const STEPS = 6; // the stepper: You … Emergency. Finish and Join are not steps.
const FINISH = STEPS;
const JOIN = STEPS + 1;
const SCENES = STEPS + 2;
const FINISH_MS = 2400; // the finish screen plays (and fades out: globals.css), then the sign-up follows
const THIS_YEAR = new Date().getFullYear();
// 20 years each: the entry year looks back from this year, the graduation year ahead
const ENTRY_YEARS = Array.from({ length: 20 }, (_, i) => String(THIS_YEAR - i)).map(
  (y) => [y, y] as const,
);
const GRADUATION_YEARS = Array.from({ length: 20 }, (_, i) => String(THIS_YEAR + i)).map(
  (y) => [y, y] as const,
);

// the two gender symbols as thin line drawings (the font symbols differ from platform to platform)
const Pictogram = (props: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {props.children}
  </svg>
);
const GENDER_GLYPH = {
  female: (
    <Pictogram>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M12 14.5V22M8.5 18.5h7" />
    </Pictogram>
  ),
  male: (
    <Pictogram>
      <circle cx="10" cy="14" r="5.5" />
      <path d="M14 10 20 4M14.5 4H20v5.5" />
    </Pictogram>
  ),
} as const;
const RELATION_GLYPH = {
  parent: "👪",
  sibling: "🧑‍🤝‍🧑",
  spouse: "💍",
  friend: "🤝",
  other: "✨",
} as const;

const never = () => () => {};

/** The browser draft is only known on the client: the story starts once the page is hydrated. */
export function Story(props: StoryProps) {
  const hydrated = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return hydrated ? (
    <Scenes {...props} draft={loadDraft()} />
  ) : (
    <div className="story story--loading" aria-busy="true" />
  );
}

type StoryProps = {
  t: Profile;
  auth: Dictionary["auth"];
  language: Language;
  policyVersion: string;
  chapters: { countryCode: string; name: string }[];
};

/** Get Started: the profile as a storyboard of short scenes, then the account. */
function Scenes(props: StoryProps & { draft: Draft | null }) {
  const { t, language } = props;
  const s = t.story;
  const [form, setForm] = useState<Flat>(() => {
    const saved = { ...fromValues(null), ...props.draft?.form };
    // the relationship is one of the cards: drop anything else (an older free-text answer)
    if (!Object.values(props.t.story.relations).includes(saved["emergency.relationship"] ?? ""))
      saved["emergency.relationship"] = "";
    return saved;
  });
  const [agreed, setAgreed] = useState(
    () => props.draft?.accepted === true && props.draft.policyVersion === props.policyVersion,
  );
  const [scene, setScene] = useState(0);
  const [run, setRun] = useState(0); // bumped by Reset: the scene starts afresh
  const [dir, setDir] = useState<1 | -1>(1);
  const [island, setIsland] = useState<Island | "">("");

  // The finish scene plays, then the sign-up follows by itself.
  useEffect(() => {
    if (scene !== FINISH) return;
    const id = setTimeout(() => {
      setDir(1);
      setScene(JOIN);
    }, FINISH_MS);
    return () => clearTimeout(id);
  }, [scene]);

  const v = (key: string) => form[key] ?? "";
  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  // The answers wait in this browser: a returning visitor finds them again.
  useEffect(() => {
    const started = Object.entries(form).some(([key, value]) => key !== "timezone" && value);
    if (!started) return;
    // the time zone is not asked: it follows the city abroad
    const timezone =
      zoneOf(form["abroad.countryCode"] ?? "", form["abroad.stateOrProvince"] ?? "") ??
      form["timezone"] ??
      "";
    const id = setTimeout(
      () =>
        saveDraft({
          form: { ...form, timezone },
          policyVersion: props.policyVersion,
          accepted: agreed,
        }),
      250,
    );
    return () => clearTimeout(id);
  }, [form, agreed, props.policyVersion]);

  const phoneOk = PhoneE164Schema.safeParse(v("emergency.phone")).success;
  const phoneBad = v("emergency.phone").trim() !== "" && !phoneOk;
  const ok = [
    v("fullName").trim() !== "" && v("gender") !== "" && v("dateOfBirth") !== "",
    v("ppiCountry") !== "",
    v("university").trim() !== "" &&
      v("educationLevel") !== "" &&
      v("major1").trim() !== "" &&
      v("yearOfEntry") !== "" &&
      v("estimatedGraduationYear") !== "" &&
      Number(v("estimatedGraduationYear")) >= Number(v("yearOfEntry")),
    ["abroad.countryCode", "abroad.stateOrProvince", "abroad.city", "abroad.line1"].every(
      (k) => v(k).trim() !== "",
    ),
    ["id.province", "id.city", "id.line1"].every((k) => v(k).trim() !== ""),
    phoneOk,
    true,
    agreed,
  ];

  // The steps open one after the other: a step can be reached only while every step before it is complete,
  // so changing an answer back to empty closes the steps after it again.
  const open = ok.slice(0, STEPS).findIndex((done) => !done);
  const reach = open < 0 ? STEPS : open; // the first incomplete step (STEPS when all are complete)
  const go = (to: number) => {
    if (to < 0 || to >= SCENES || to > reach) return;
    setDir(to > scene ? 1 : -1);
    setScene(to);
    // a small head start: the country of the PPI for the address
    if (to === 3 && !v("abroad.countryCode") && v("ppiCountry"))
      set("abroad.countryCode", v("ppiCountry"));
  };
  const reset = () => {
    clearDraft();
    setForm(fromValues(null));
    setAgreed(false);
    setIsland("");
    setDir(-1);
    setScene(0);
    setRun((n) => n + 1);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ok[scene]) go(scene + 1);
  };

  const countries = useChoices("", loadCountries);
  const abroadCountry = v("abroad.countryCode");
  const provinces = useChoices(abroadCountry, loadProvinces);
  const cities = useChoices(`${abroadCountry}|${v("abroad.stateOrProvince")}`, loadCities);
  const regencies = INDONESIA_PROVINCES.find((p) => p.name === v("id.province"))?.regencies ?? [];
  const countryOptions = (countries ?? [])
    .map((code) => [code, countryName(code, language)] as const)
    .sort((a, b) => a[1].localeCompare(b[1], language));
  const chapters = [...props.chapters].sort((a, b) => a.name.localeCompare(b.name, language));
  const pickAbroadCountry = (code: string) => {
    setForm((f) => ({
      ...f,
      "abroad.countryCode": code,
      "abroad.stateOrProvince": "",
      "abroad.city": "",
    }));
  };
  const isle: Island | "" = island || islandOf(v("id.province"));
  const provinceOptions = INDONESIA_PROVINCES.filter((p) => !isle || islandOf(p.name) === isle).map(
    (p) => [p.name, p.name] as const,
  );
  const pickProvince = (name: string) => {
    if (isle) setIsland(isle);
    setForm((f) => ({
      ...f,
      "id.province": name,
      "id.city": name === f["id.province"] ? (f["id.city"] ?? "") : "",
    }));
  };
  const pickRegency = (name: string, regency: string) => {
    if (isle) setIsland(isle);
    setForm((f) => ({ ...f, "id.province": name, "id.city": regency }));
  };
  const pickIsland = (next: Island | "") => {
    setIsland(next);
    if (!next || (v("id.province") && islandOf(v("id.province")) !== next))
      setForm((f) => ({ ...f, "id.province": "", "id.city": "" }));
  };

  const text = (id: string, key: string, auto?: string) => (
    <input
      id={id}
      className="ui-input"
      value={v(key)}
      autoComplete={auto ?? "off"}
      onChange={(e) => set(key, e.target.value)}
    />
  );
  const area = (id: string, key: string) => (
    <textarea
      id={id}
      className="ui-input site-profile-area"
      rows={3}
      maxLength={500}
      value={v(key)}
      onChange={(e) => set(key, e.target.value)}
    />
  );

  const scenes: ReactNode[] = [
    <>
      <h2 className="story-section">{s.sections.you}</h2>
      <Ask id="s-name" label={t.fullName} tip={s.tips.fullName} done={v("fullName").trim() !== ""}>
        {text("s-name", "fullName", "name")}
      </Ask>
      <Ask id="s-gender" label={t.gender} tip={s.tips.gender} done={v("gender") !== ""}>
        <Cards
          art
          label={t.gender}
          value={v("gender")}
          options={GENDERS.map((g) => [g, t.genders[g], GENDER_GLYPH[g]] as const)}
          onChange={(value) => set("gender", value)}
        />
      </Ask>
      <Ask id="s-dob" label={t.dateOfBirth} tip={s.tips.dateOfBirth} done={v("dateOfBirth") !== ""}>
        <input
          id="s-dob"
          className="ui-input"
          type="date"
          autoComplete="bday"
          max={new Date().toISOString().slice(0, 10)}
          value={v("dateOfBirth")}
          onChange={(e) => set("dateOfBirth", e.target.value)}
        />
      </Ask>
    </>,
    <>
      <h2 className="story-section">{s.sections.country}</h2>
      <Ask id="s-ppi" label={t.ppiCountry} tip={s.tips.ppiCountry} done={v("ppiCountry") !== ""}>
        <Cards
          grid
          label={t.ppiCountry}
          value={v("ppiCountry")}
          options={chapters.map(
            (c) => [c.countryCode, c.name, <Flag code={c.countryCode} />] as const,
          )}
          onChange={(code) => set("ppiCountry", code)}
        />
      </Ask>
    </>,
    <>
      <h2 className="story-section">{s.sections.education}</h2>
      <CampusPicker
        t={t}
        countryCode={v("ppiCountry")}
        value={{ id: v("universityId") || null, name: v("university") }}
        onChange={({ id, name }) =>
          setForm((f) => ({ ...f, universityId: id ?? "", university: name }))
        }
        error={undefined}
        canPropose={false}
      />
      <Ask
        id="s-level"
        label={t.educationLevel}
        tip={s.tips.level}
        done={v("educationLevel") !== ""}
      >
        <Cards
          label={t.educationLevel}
          value={v("educationLevel")}
          options={EDUCATION_LEVELS.map((l) => [l, t.levels[l], null] as const)}
          chips
          onChange={(value) => set("educationLevel", value)}
        />
      </Ask>
      <Ask id="s-major" label={t.majors} tip={s.tips.major} done={v("major1").trim() !== ""}>
        {text("s-major", "major1")}
      </Ask>
      <div className="story-pair">
        <Ask
          id="s-entry"
          label={t.yearOfEntry}
          tip={s.tips.yearOfEntry}
          done={v("yearOfEntry") !== ""}
        >
          <Pick
            id="s-entry"
            t={t}
            value={v("yearOfEntry")}
            options={ENTRY_YEARS}
            onChange={(value) => set("yearOfEntry", value)}
          />
        </Ask>
        <Ask
          id="s-grad"
          label={t.graduationYear}
          tip={s.tips.graduationYear}
          done={v("estimatedGraduationYear") !== ""}
        >
          <Pick
            id="s-grad"
            t={t}
            value={v("estimatedGraduationYear")}
            options={GRADUATION_YEARS}
            onChange={(value) => set("estimatedGraduationYear", value)}
          />
        </Ask>
      </div>
      {v("yearOfEntry") !== "" &&
        v("estimatedGraduationYear") !== "" &&
        Number(v("estimatedGraduationYear")) < Number(v("yearOfEntry")) && (
          <p className="story-map__hint" role="status" data-warn>
            {s.timeline.order}
          </p>
        )}
    </>,
    <>
      <h2 className="story-section">{s.sections.abroad}</h2>
      <Ask id="s-a-country" label={t.countryCode} tip={s.tips.country} done={abroadCountry !== ""}>
        <Pick
          id="s-a-country"
          t={t}
          value={abroadCountry}
          options={countryOptions}
          onChange={pickAbroadCountry}
        />
      </Ask>
      <Ask
        id="s-a-province"
        label={t.stateOrProvince}
        tip={s.tips.province}
        done={v("abroad.stateOrProvince") !== ""}
      >
        <Place
          id="s-a-province"
          t={t}
          value={v("abroad.stateOrProvince")}
          list={abroadCountry ? provinces : []}
          onChange={(value) =>
            setForm((f) => ({ ...f, "abroad.stateOrProvince": value, "abroad.city": "" }))
          }
        />
      </Ask>
      <Ask id="s-a-city" label={t.city} tip={s.tips.city} done={v("abroad.city") !== ""}>
        <Place
          id="s-a-city"
          t={t}
          value={v("abroad.city")}
          list={v("abroad.stateOrProvince") ? cities : []}
          onChange={(value) => set("abroad.city", value)}
        />
      </Ask>
      <Ask
        id="s-a-line"
        label={t.line1}
        tip={s.tips.address}
        done={v("abroad.line1").trim() !== ""}
      >
        {area("s-a-line", "abroad.line1")}
      </Ask>
    </>,
    <>
      <h2 className="story-section">{s.sections.home}</h2>
      <Ask id="s-island" label={s.islandLabel} tip={s.tips.island} done={isle !== ""}>
        <RegencyMap
          island={isle}
          province={v("id.province")}
          regency={v("id.city")}
          labels={{
            ...s.regionMap,
            zoomIn: s.map.zoomIn,
            zoomOut: s.map.zoomOut,
            reset: s.map.reset,
          }}
          islandNames={s.islands}
          onIsland={pickIsland}
          onProvince={pickProvince}
          onRegency={pickRegency}
        />
      </Ask>
      <details className="story-advanced">
        <summary>{s.advanced}</summary>
        <div className="story-advanced__body">
          <Ask
            id="s-i-province"
            label={t.province}
            tip={s.tips.province}
            done={v("id.province") !== ""}
          >
            <Pick
              id="s-i-province"
              t={t}
              value={v("id.province")}
              options={provinceOptions}
              onChange={(value) => setForm((f) => ({ ...f, "id.province": value, "id.city": "" }))}
            />
          </Ask>
          <Ask id="s-i-city" label={t.regency} tip={s.tips.city} done={v("id.city") !== ""}>
            <Pick
              id="s-i-city"
              t={t}
              value={v("id.city")}
              options={regencies.map((r) => [r, r] as const)}
              onChange={(value) => set("id.city", value)}
              disabled={regencies.length === 0}
            />
          </Ask>
        </div>
      </details>
      <Ask id="s-i-line" label={t.line1} tip={s.tips.address} done={v("id.line1").trim() !== ""}>
        {area("s-i-line", "id.line1")}
      </Ask>
    </>,
    <>
      <h2 className="story-section">{s.sections.emergency}</h2>
      <Ask
        id="s-e-name"
        label={t.emergencyName}
        tip={s.tips.emergencyName}
        done={v("emergency.name").trim() !== ""}
      >
        {text("s-e-name", "emergency.name", "off")}
      </Ask>
      <Ask id="s-e-phone" label={t.emergencyPhone} tip={s.tips.emergencyPhone} done={phoneOk}>
        <input
          id="s-e-phone"
          className="ui-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+62 812 3456 7890"
          maxLength={20}
          aria-invalid={phoneBad || undefined}
          aria-describedby={phoneBad ? "s-e-phone-error" : undefined}
          value={v("emergency.phone")}
          onChange={(e) => set("emergency.phone", e.target.value)}
        />
        {phoneBad ? (
          <p id="s-e-phone-error" className="ui-message" role="alert">
            {t.emergencyPhoneInvalid}
          </p>
        ) : null}
      </Ask>
      <Ask
        id="s-e-rel"
        label={t.emergencyRelationship}
        tip={s.tips.relationship}
        done={v("emergency.relationship").trim() !== ""}
      >
        <Cards
          small
          label={t.emergencyRelationship}
          value={
            Object.keys(s.relations).find(
              (k) => s.relations[k as keyof typeof s.relations] === v("emergency.relationship"),
            ) ?? ""
          }
          options={(Object.keys(RELATION_GLYPH) as (keyof typeof RELATION_GLYPH)[]).map(
            (k) => [k, s.relations[k], RELATION_GLYPH[k]] as const,
          )}
          onChange={(k) =>
            set("emergency.relationship", s.relations[k as keyof typeof s.relations])
          }
        />
      </Ask>
    </>,
    <div className="story-finish">
      <div className="story-finish__badge">
        <svg viewBox="0 0 52 52" aria-hidden="true">
          <circle cx="26" cy="26" r="24" pathLength="1" />
          <path d="M15 27l8 8 14-16" pathLength="1" />
        </svg>
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} aria-hidden="true" style={{ "--i": i } as CSSProperties} />
        ))}
      </div>
      <h1>{s.finish.title}</h1>
    </div>,
    <>
      <div className="auth-card story-join">
        <a href="/" className="auth-logo">
          {/* eslint-disable-next-line @next/next/no-img-element -- same static file as the site header logo */}
          <img src="/logo.webp" alt="PPIDK Asiania" width={3286} height={1024} />
        </a>
        <AuthTextContext value={props.auth}>
          <SignUpForm locked={!agreed}>
            <label className="site-profile-consent">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                {t.consent}{" "}
                <a href="/privacy" target="_blank" rel="noopener">
                  {t.consentLink}
                </a>
              </span>
            </label>
          </SignUpForm>
        </AuthTextContext>
      </div>
    </>,
  ];

  const heading =
    [s.you, s.country, s.education, s.abroad, s.home, s.emergency, s.finish, s.join][scene] ??
    s.you;
  // none of it on the finish animation and the sign-up
  const nav = scene < FINISH && (
    <div className="story-nav">
      {scene > 0 && (
        <button
          type="button"
          className="site-settings-button"
          data-variant="outline"
          onClick={() => go(scene - 1)}
        >
          {s.back}
        </button>
      )}
      <button
        type="submit"
        form="story-form"
        className="site-settings-button"
        disabled={!ok[scene]}
      >
        {s.next}
      </button>
    </div>
  );

  // the sign-up is the sign-in page itself: the globe and the same card, no top bar or steps
  if (scene === JOIN)
    return (
      <div className="auth-page">
        <AuthArt />
        {scenes[JOIN]}
      </div>
    );

  return (
    <div className="story" data-center={scene >= FINISH || undefined}>
      <header className="story-top">
        <a href="/" className="story-logo">
          {/* eslint-disable-next-line @next/next/no-img-element -- same static file as the site header logo */}
          <img src="/logo.webp" alt="PPIDK Asiania" width={3286} height={1024} />
        </a>
        <div className="story-top__links">
          {/* first step only: changing the language loads the page again, and the story always opens on this step */}
          {scene === 0 && <LanguageSwitch current={language} />}
          <Link href="/login" className="story-signin">
            {s.signIn}
          </Link>
        </div>
      </header>
      {scene < FINISH && (
        <div className="story-progress">
          <ol
            className="story-bar"
            aria-label={s.frames.join(", ")}
            style={{ "--i": scene } as CSSProperties}
          >
            {s.frames.map((label, i) => (
              <li key={label} style={{ "--k": i } as CSSProperties}>
                <button
                  type="button"
                  className="story-bar__seg"
                  aria-label={label}
                  aria-current={i === scene ? "step" : undefined}
                  disabled={i > reach}
                  onClick={() => go(i)}
                />
                {/* white while every step up to it is complete (also under the gold); it turns back when an answer goes */}
                <span
                  className="story-bar__track"
                  data-state={i < reach ? "done" : "todo"}
                  aria-hidden="true"
                />
              </li>
            ))}
          </ol>
          <div className="story-progress__row">
            <p className="story-progress__text" aria-live="polite">
              {s.stepOf.replace("{n}", String(scene + 1)).replace("{total}", String(STEPS))}
              <span className="story-progress__dot" aria-hidden="true" />
              {s.duration}
            </p>
            <button type="button" className="story-progress__reset" onClick={reset}>
              {s.reset}
            </button>
          </div>
        </div>
      )}
      <div className="story-stage" data-center={scene >= FINISH || undefined}>
        <section key={`${run}-${scene}`} className="story-scene" data-dir={dir} data-scene={scene}>
          {scene !== FINISH && <h1 className="story-sr">{heading.title}</h1>}
          {scene < FINISH ? (
            <form id="story-form" className="story-form" onSubmit={submit} noValidate>
              {scenes[scene]}
            </form>
          ) : (
            scenes[scene]
          )}
        </section>
      </div>
      {/* outside the sliding scene: a transform would otherwise trap its fixed position */}
      {nav}
    </div>
  );
}
