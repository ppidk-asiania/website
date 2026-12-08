import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  DIVISION_ROLES,
  divisionRoleTitle,
  roleTitle,
  type PublicUnitMember,
} from "@website/domain/organizations";
import { UnitTabs } from "@/components/unit-tabs";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { activeChapters } from "@/server/chapters";
import {
  activePeriodLabel,
  coreUnitPages,
  orgUnitPage,
  periodYear,
  publicPeriods,
} from "@/server/org-chart";

export const instant = false;

/** Kepala first, then Wakil Kepala, Sekretaris, Bendahara, Staff; other roles (the core page) keep the board order. */
const rank = (m: PublicUnitMember) => {
  const at = DIVISION_ROLES.findIndex((role) => role === m.role);
  return at < 0 ? DIVISION_ROLES.length : at;
};
const byRole = (members: readonly PublicUnitMember[]) =>
  [...members].sort((a, b) => rank(a) - rank(b));
/** A division shows three rows: Kepala, the core members (Wakil Kepala, Sekretaris, Bendahara), then Staff. */
const rowsOf = (members: readonly PublicUnitMember[]) => {
  const sorted = byRole(members);
  return {
    heads: sorted.filter((m) => m.role === "Kepala"),
    cores: sorted.filter((m) => m.role !== "Kepala" && m.role !== "Staff"),
    staffs: sorted.filter((m) => m.role === "Staff"),
  };
};

/** The six core units (Sekjen, Wakil, Sekretaris Eksekutif, Wakil, Bendahara, Wakil) share this one page. */
const CORE = "core";

async function load(slug: string, periodId?: string) {
  if (slug === CORE) {
    const pages = await coreUnitPages(periodId);
    return pages.length > 0 ? { name: null, pages } : null;
  }
  const page = await orgUnitPage(slug, periodId);
  return page ? { name: page.name, pages: [page] } : null;
}

/** The period in the address ("20262027") as a period a visitor may see, with all of them for the arrows. */
async function periodOf(year: string) {
  const periods = await publicPeriods();
  const found = periods.find((x) => periodYear(x.name) === year);
  return found ? { id: found.id, periods } : null;
}

// a period that lacks this unit still shows the page, empty, under the unit's current name
const unitIn = async (slug: string, periodId: string) =>
  (await load(slug, periodId)) ??
  (await load(slug).then((now) => (now ? { name: now.name, pages: [] } : null)));

export async function generateMetadata({
  params,
}: PageProps<"/about/structure/[period]/[unit]">): Promise<Metadata> {
  const { period: year, unit: slug } = await params;
  const t = DICTIONARIES[languageFrom((await cookies()).get(LANG_COOKIE)?.value)];
  const found = await periodOf(year);
  const unit = found ? await unitIn(slug, found.id) : null;
  return unit ? { title: unit.name ?? t.structure.core } : {};
}

export default async function StructureUnitPage({
  params,
  searchParams,
}: PageProps<"/about/structure/[period]/[unit]">) {
  const { period: year, unit: slug } = await params;
  const { d } = await searchParams;
  const found = await periodOf(year);
  const unit = found ? await unitIn(slug, found.id) : null;
  if (!found || !unit) notFound();
  const periodId = found.id;
  const t = DICTIONARIES[languageFrom((await cookies()).get(LANG_COOKIE)?.value)];
  const [chapters, period] = await Promise.all([activeChapters(), activePeriodLabel(periodId)]);
  const { periods } = found;
  const countries = new Map(chapters.map((c) => [c.id, c.name]));

  // the lead is the Sekjen on the core page, the Kepala in a team; everyone else follows in the grid
  const team = unit.pages.flatMap((p) => p.members);
  const lead = unit.name === null ? team[0] : team.find((m) => m.role === "Kepala");
  const others = byRole(team.filter((m) => m !== lead));
  // tab 0 is the unit's own team, then one tab per division; no divisions, no tabs
  const divisions = unit.pages.flatMap((p) => p.divisions);
  const initial = divisions[Number(d) - 1] ? Number(d) : 0;

  // the unit's team carries the unit in its titles ("Direktur Komunikasi Digital"), a division's people the division
  const first = unit.pages[0];
  const teamTitle = (m: PublicUnitMember) =>
    unit.name !== null && first ? roleTitle(m.role, { type: first.type, name: unit.name }) : m.role;
  const person = (
    m: PublicUnitMember,
    key: string,
    title: (m: PublicUnitMember) => string,
    isLead = false,
  ) => {
    const country = m.chapterId ? countries.get(m.chapterId) : undefined;
    return (
      <li key={key} className={`site-unit__person${isLead ? " site-unit__person--lead" : ""}`}>
        {m.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- Storage thumbnail (WebP); dims come from the DB row
          <img
            className="site-unit__photo"
            src={m.photo.thumbUrl}
            alt=""
            width={m.photo.width}
            height={m.photo.height}
            loading="lazy"
          />
        ) : (
          <span className="site-unit__photo" aria-hidden="true" />
        )}
        <strong className="site-unit__name">{m.name}</strong>
        <span className="site-unit__role">{title(m)}</span>
        {country ? <span className="site-unit__country">{country}</span> : null}
      </li>
    );
  };
  // periods run newest first: left goes to the older one, right to the newer one
  const at = periods.findIndex((x) => x.id === period?.id);
  const older = at >= 0 ? periods[at + 1] : undefined;
  const newer = at > 0 ? periods[at - 1] : undefined;
  const step = (to: { id: string; name: string } | undefined, path: string) => {
    const icon = (
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d={path}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
    return to ? (
      <a href={`/about/structure/${periodYear(to.name)}/${slug}`} aria-label={to.name}>
        {icon}
      </a>
    ) : (
      <span aria-hidden="true">{icon}</span>
    );
  };
  const grid = (
    members: readonly PublicUnitMember[],
    key: string,
    title: (m: PublicUnitMember) => string,
  ) => (
    <ul className="site-unit__grid">{members.map((m, i) => person(m, `${key}-${i}`, title))}</ul>
  );
  const empty = <p className="site-unit__empty">{t.structure.empty}</p>;
  const teamPanel =
    team.length === 0 ? (
      empty
    ) : (
      <>
        {lead ? <ul className="site-unit__lead">{person(lead, "lead", teamTitle, true)}</ul> : null}
        {others.length > 0 ? grid(others, "team", teamTitle) : null}
      </>
    );
  const divisionPanels = divisions.map(({ name, members }, n) => {
    const title = (m: PublicUnitMember) => divisionRoleTitle(m.role, name);
    const { heads, cores, staffs } = rowsOf(members);
    return members.length === 0 ? (
      empty
    ) : (
      <>
        {heads.length > 0 ? (
          <ul className="site-unit__lead">
            {heads.map((m, i) => person(m, `h${i}`, title, true))}
          </ul>
        ) : null}
        {cores.length > 0 ? grid(cores, `c${n}`, title) : null}
        {staffs.length > 0 ? grid(staffs, `s${n}`, title) : null}
      </>
    );
  });
  const tabs = [
    `${unit.pages[0]?.type === "biro" ? t.structure.biro : t.structure.direktorat} ${unit.name ?? t.structure.core}`,
    ...divisions.map((x) => `${t.structure.divisions} ${x.name}`),
  ];

  return (
    <main className="site-lists site-lists--news site-unit">
      <div className="site-lists__inner">
        <div className="site-unit__bar">
          <a className="site-unit__back" href="/about">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M19 12H5m7-7-7 7 7 7"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t.structure.back}
          </a>
          <div className="site-unit__period-nav">
            {step(older, "M15 18l-6-6 6-6")}
            <span>{period?.name}</span>
            {step(newer, "M9 18l6-6-6-6")}
          </div>
        </div>
        <h1 className="site-lists__title site-unit__title">{unit.name ?? t.structure.core}</h1>
        {period ? (
          <p className="site-unit__period">
            {t.structure.period} {period.name}
            {period.cabinet ? ` | ${period.cabinet}` : ""}
          </p>
        ) : null}
        <UnitTabs
          label={t.structure.divisions}
          tabs={divisions.length > 0 ? tabs : []}
          panels={[teamPanel, ...divisionPanels]}
          initial={initial}
        />
      </div>
    </main>
  );
}
