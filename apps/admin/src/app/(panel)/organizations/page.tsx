import { CHAPTER_SIGNAL_LABELS } from "@website/domain/organizations";
import { mergeCandidates } from "@website/domain/members";
import { can, scopedChapterIds } from "@website/permissions";
import { AccessMessage } from "@/components/access-message";
import { toChapterItem } from "@/components/chapters-model";
import { formatUtc } from "@/components/format";
import { OrganizationsPage, type OrgView } from "@/components/organizations-page";
import { toPeriodItem } from "@/components/periods-model";
import { requireAdminViewer } from "@/server/context";
import { adminReads, chapterRecords } from "@/server/wiring";

export const instant = false;

const VIEWS: readonly OrgView[] = ["period", "ppi", "universities", "documents"];

export default async function OrganizationsRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireAdminViewer("/organizations", "organizations.read");
  if (typeof viewer === "string") return <AccessMessage reason={viewer} />;
  const params = await searchParams;
  const canReadPeriods = can(viewer.principal, "periods.read");
  const canReadUniversities = can(viewer.principal, "universities.read");
  const contactScope = scopedChapterIds(viewer.principal, "organizations.edit");
  const [chapters, periods, pending, feeds] = await Promise.all([
    adminReads.listChapters(),
    canReadPeriods ? adminReads.listPeriods() : null,
    canReadUniversities ? adminReads.listPendingUniversities() : null,
    adminReads.listEventFeeds(),
  ]);
  const signals = await chapterRecords().signals(chapters);
  const feedOf = new Map(feeds.map((f) => [f.chapterId, f]));
  const chapterItems = chapters.map((c) => toChapterItem(c, feedOf.get(c.id) ?? null));

  let universities = null;
  if (pending) {
    const countries = [
      ...new Map(chapterItems.map((c) => [c.countryCode, c.country])).entries(),
    ].sort((a, b) => a[1].localeCompare(b[1]));
    const asked = typeof params["country"] === "string" ? params["country"].toUpperCase() : "";
    const country = countries.some(([code]) => code === asked) ? asked : (countries[0]?.[0] ?? "");
    const codes = [...new Set([country, ...pending.map((u) => u.countryCode)])].filter(Boolean);
    const approved = new Map(
      await Promise.all(
        codes.map(async (c) => [c, await adminReads.listApprovedUniversities(c)] as const),
      ),
    );
    universities = {
      country,
      countries: countries.map(([code, name]) => ({ code, name })),
      approved: (approved.get(country) ?? []).map((u) => ({
        id: u.id,
        version: u.version,
        name: u.name,
        city: u.city,
        source: u.source,
      })),
      requests: pending.map((u) => ({
        id: u.id,
        version: u.version,
        name: u.name,
        countryCode: u.countryCode,
        city: u.city,
        submittedBy: u.submittedBy,
        proposedAt: formatUtc(u.createdAt),
        candidates: mergeCandidates(u, approved.get(u.countryCode) ?? []).map((c) => ({
          id: c.id,
          name: c.name,
        })),
      })),
      canEdit: can(viewer.principal, "universities.edit"),
    };
  }

  const documents = {
    rows: (await adminReads.listOrgDocuments()).map((d) => ({
      id: d.id,
      version: d.version,
      type: d.type,
      title: d.title,
      versionLabel: d.versionLabel,
      date: d.date,
      file: d.file,
      link: d.link,
      published: d.published,
    })),
    canEdit: can(viewer.principal, "organizations.edit"),
  };

  const view = VIEWS.find((v) => v === params["view"]) ?? "period";
  return (
    <OrganizationsPage
      chapters={chapterItems}
      signals={Object.fromEntries(
        chapters.flatMap((c) => {
          const s = signals.get(c.id);
          return s ? [[c.id, CHAPTER_SIGNAL_LABELS[s.signal]]] : [];
        }),
      )}
      canEdit={can(viewer.principal, "organizations.edit")}
      contactEditIds={contactScope === "all" ? [] : contactScope}
      periods={periods?.map(toPeriodItem) ?? null}
      canEditPeriods={can(viewer.principal, "periods.edit")}
      universities={universities}
      documents={documents}
      initialView={view}
    />
  );
}
