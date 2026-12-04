"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { EDUCATION_LEVELS, GENDERS, INDONESIA_PROVINCES } from "@website/domain/members";
import { CountryMap, type CountryMapHandle } from "@website/ui";
import { SignUpForm } from "@/app/signup/signup-form";
import { AuthTextContext } from "@/components/auth-form";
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
import { loadDraft, saveDraft, type Draft } from "@/lib/signup-draft";
import zoneCountries from "@/lib/zone-countries.json";
import { islandOf, type Island } from "@/lib/indonesia-islands";
import { RegencyMap } from "./regency-map";
import { Ask, Cards, DobWheel, flag, Pick, Place, YearDial, type Profile } from "./story-parts";
import { ZoneDial } from "./zone-dial";

const STEPS = 7; // the stepper: You … Time zone. Finish and Join are not steps.
const FINISH = STEPS;
const JOIN = STEPS + 1;
const SCENES = STEPS + 2;
const FINISH_MS = 2400; // the "Hooray" animation plays this long, then the sign-up follows
const ZONES = zoneCountries as Record<string, string[]>;
const THIS_YEAR = new Date().getFullYear();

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

/** The zone to start the clock on: one of the member's PPI country, else Jakarta. */
const zoneFor = (country: string) =>
  Object.keys(ZONES).find((zone) => ZONES[zone]?.includes(country)) ?? "Asia/Jakarta";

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
  const MONTHS = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(language, { month: "long" }).format(new Date(2000, i, 1)),
  );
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
  const [furthest, setFurthest] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const abroadMap = useRef<CountryMapHandle>(null);
  const [island, setIsland] = useState<Island | "">("");

  // The finish scene plays, then the sign-up follows by itself.
  useEffect(() => {
    if (scene !== FINISH) return;
    const id = setTimeout(() => {
      setDir(1);
      setScene(JOIN);
      setFurthest(JOIN);
    }, FINISH_MS);
    return () => clearTimeout(id);
  }, [scene]);

  const v = (key: string) => form[key] ?? "";
  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  // The answers wait in this browser: a returning visitor finds them again.
  useEffect(() => {
    const started = Object.entries(form).some(([key, value]) => key !== "timezone" && value);
    if (!started) return;
    const id = setTimeout(
      () => saveDraft({ form, policyVersion: props.policyVersion, accepted: agreed }),
      250,
    );
    return () => clearTimeout(id);
  }, [form, agreed, props.policyVersion]);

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
    v("emergency.phone").trim() !== "",
    v("timezone") !== "",
    true,
    agreed,
  ];

  const go = (to: number) => {
    if (to < 0 || to >= SCENES || to > furthest + 1) return;
    setDir(to > scene ? 1 : -1);
    setScene(to);
    setFurthest((f) => Math.max(f, to));
    // small head starts: the country of the PPI for the address, a zone of it for the clock
    if (to === 3 && !v("abroad.countryCode") && v("ppiCountry"))
      set("abroad.countryCode", v("ppiCountry"));
    if (to === 6 && !(v("timezone") in ZONES)) set("timezone", zoneFor(v("ppiCountry")));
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
    abroadMap.current?.fitTo(code);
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
        <DobWheel
          label={t.dateOfBirth}
          names={s.dob}
          months={MONTHS}
          value={v("dateOfBirth")}
          onChange={(value) => set("dateOfBirth", value)}
        />
      </Ask>
    </>,
    <>
      <Ask id="s-ppi" label={t.ppiCountry} tip={s.tips.ppiCountry} done={v("ppiCountry") !== ""}>
        <Cards
          grid
          label={t.ppiCountry}
          value={v("ppiCountry")}
          options={chapters.map((c) => [c.countryCode, c.name, flag(c.countryCode)] as const)}
          onChange={(code) => set("ppiCountry", code)}
        />
      </Ask>
    </>,
    <>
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
      <Ask
        id="s-entry"
        label={t.yearOfEntry}
        tip={s.tips.yearOfEntry}
        done={v("yearOfEntry") !== ""}
      >
        <YearDial
          label={t.yearOfEntry}
          value={v("yearOfEntry")}
          min={THIS_YEAR - 19}
          max={THIS_YEAR}
          anchor={THIS_YEAR}
          onChange={(value) => set("yearOfEntry", value)}
        />
      </Ask>
      <Ask
        id="s-grad"
        label={t.graduationYear}
        tip={s.tips.graduationYear}
        done={v("estimatedGraduationYear") !== ""}
      >
        <YearDial
          label={t.graduationYear}
          value={v("estimatedGraduationYear")}
          min={THIS_YEAR}
          max={THIS_YEAR + 19}
          anchor={THIS_YEAR + 3}
          onChange={(value) => set("estimatedGraduationYear", value)}
        />
        {v("yearOfEntry") !== "" &&
          v("estimatedGraduationYear") !== "" &&
          Number(v("estimatedGraduationYear")) < Number(v("yearOfEntry")) && (
            <p className="story-map__hint" role="status" data-warn>
              {s.timeline.order}
            </p>
          )}
      </Ask>
    </>,
    <>
      <div className="story-map">
        <div className="story-map__frame">
          <CountryMap
            ref={abroadMap}
            locale={language}
            labels={{ ...s.map, map: s.world.map }}
            marked={countries ?? []}
            selected={abroadCountry || null}
            onSelect={(code) => countries?.includes(code) && pickAbroadCountry(code)}
          />
        </div>
        <p className="story-map__hint">{s.world.hint}</p>
      </div>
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
      <Ask
        id="s-e-name"
        label={t.emergencyName}
        tip={s.tips.emergencyName}
        done={v("emergency.name").trim() !== ""}
      >
        {text("s-e-name", "emergency.name", "off")}
      </Ask>
      <Ask
        id="s-e-phone"
        label={t.emergencyPhone}
        tip={s.tips.emergencyPhone}
        done={v("emergency.phone").trim() !== ""}
      >
        <input
          id="s-e-phone"
          className="ui-input"
          type="tel"
          autoComplete="off"
          value={v("emergency.phone")}
          onChange={(e) => set("emergency.phone", e.target.value)}
        />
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
    <ZoneDial value={v("timezone")} onChange={(zone) => set("timezone", zone)} labels={s.clock} />,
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
      <p>{s.finish.hooray}</p>
    </div>,
    <>
      <label className="site-profile-consent">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          {t.consent}{" "}
          <a href="/privacy" target="_blank" rel="noopener">
            {t.consentLink}
          </a>{" "}
          ({props.policyVersion})
        </span>
      </label>
      <div className="story-signup" inert={!agreed} data-locked={!agreed || undefined}>
        <AuthTextContext value={props.auth}>
          <SignUpForm />
        </AuthTextContext>
      </div>
    </>,
  ];

  const heading =
    [s.you, s.country, s.education, s.abroad, s.home, s.emergency, s.zone, s.finish, s.join][
      scene
    ] ?? s.you;
  const nav = (
    <div className="story-nav">
      {scene > 0 && (
        <button
          type="button"
          className="site-settings-button"
          data-variant="outline"
          onClick={() => go(scene === JOIN ? FINISH - 1 : scene - 1)}
        >
          {s.back}
        </button>
      )}
      {scene < FINISH && (
        <button
          type="submit"
          form="story-form"
          className="site-settings-button"
          disabled={!ok[scene]}
        >
          {s.next}
        </button>
      )}
    </div>
  );

  return (
    <div className="story">
      <header className="story-top">
        <a href="/" className="story-logo">
          {/* eslint-disable-next-line @next/next/no-img-element -- same static file as the site header logo */}
          <img src="/logo.webp" alt="PPIDK Asiania" width={3286} height={1024} />
        </a>
        <Link href="/login" className="story-signin">
          {s.signIn}
        </Link>
      </header>
      <div className="story-progress">
        <ol className="story-bar" aria-label={s.frames.join(", ")}>
          {s.frames.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                className="story-bar__seg"
                data-state={i === scene ? "now" : i < scene || i < furthest ? "done" : "todo"}
                aria-label={label}
                aria-current={i === scene ? "step" : undefined}
                disabled={i > furthest}
                onClick={() => go(i)}
              />
            </li>
          ))}
        </ol>
        <p
          className="story-progress__text"
          aria-live="polite"
          data-done={scene >= FINISH || undefined}
        >
          {s.stepOf
            .replace("{n}", String(Math.min(scene + 1, STEPS)))
            .replace("{total}", String(STEPS))}
          <span className="story-progress__dot" aria-hidden="true" />
          {s.duration}
        </p>
      </div>
      <div className="story-stage">
        <section key={scene} className="story-scene" data-dir={dir} data-scene={scene}>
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
