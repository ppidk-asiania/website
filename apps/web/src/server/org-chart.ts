import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { lazyEnv } from "@website/config/env";
import { createSqlOrgUnitReader } from "@website/db/sql";
import type { PublicOrgUnit, PublicUnitPage } from "@website/domain/organizations";
import { webDb } from "./db";

const reader = lazyEnv(() => createSqlOrgUnitReader(webDb()));

/** "2026/2027" → "20262027", the period in a public address. */
export const periodYear = (name: string) => name.replace(/\D/g, "");

export async function orgChartUnits(): Promise<PublicOrgUnit[]> {
  "use cache";
  cacheTag("orgUnits");
  cacheLife("minutes");
  return reader().activeChart();
}

export async function activePeriodLabel(
  periodId?: string,
): Promise<{ id: string; name: string; cabinet: string } | null> {
  "use cache";
  cacheTag("orgUnits");
  cacheLife("minutes");
  return reader().activePeriod(periodId);
}

export async function publicPeriods(): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheTag("orgUnits");
  cacheLife("minutes");
  return reader().periods();
}

export async function orgUnitPage(slug: string, periodId?: string): Promise<PublicUnitPage | null> {
  "use cache";
  cacheTag("orgUnits");
  cacheLife("minutes");
  return reader().activeUnit(slug, periodId);
}

export async function coreUnitPages(periodId?: string): Promise<PublicUnitPage[]> {
  "use cache";
  cacheTag("orgUnits");
  cacheLife("minutes");
  return reader().activeCore(periodId);
}
