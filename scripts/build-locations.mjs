#!/usr/bin/env node
// Rebuilds the Asia + Oceania part of `country-state-city` (a devDependency of apps/web, never loaded at
// runtime): apps/web/src/server/locations.json = { "JP": { "Tokyo": ["Adachi", ...] } } and
// apps/web/src/lib/zone-countries.json = { "Asia/Tokyo": ["JP"] } (the Get Started clock).
// Run after bumping that package: node scripts/build-locations.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = "country-state-city"; // a variable: only apps/web can resolve it, not the root typecheck
const require = createRequire(resolve(root, "apps/web/package.json"));
/** @type {{ Country: { getAllCountries(): { isoCode: string, timezones?: { zoneName: string }[] }[] }, State: { getStatesOfCountry(country: string): { name: string, isoCode: string }[] }, City: { getCitiesOfState(country: string, state: string): { name: string }[] } }} */
const { City, Country, State } = require(PACKAGE);

// UN regions "Asia" and "Oceania" (with their territories); members live in one of them.
const REGION = new Set(
  (
    "AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE " +
    "AU NZ FJ PG SB VU NC PF WS TO TV KI NR MH FM PW CK NU TK WF AS GU MP PN NF CX CC HM UM"
  ).split(" "),
);

/** @type {Record<string, Record<string, string[]>>} */
const data = {};
for (const { isoCode } of Country.getAllCountries()) {
  if (!REGION.has(isoCode)) continue;
  data[isoCode] = {};
  for (const state of State.getStatesOfCountry(isoCode)) {
    const names = City.getCitiesOfState(isoCode, state.isoCode).map((city) => city.name);
    data[isoCode][state.name] = [...new Set(names)];
  }
}
writeFileSync(resolve(root, "apps/web/src/server/locations.json"), JSON.stringify(data));

/** @type {Record<string, string[]>} */
const zones = {};
for (const { isoCode, timezones } of Country.getAllCountries()) {
  if (!REGION.has(isoCode)) continue;
  for (const { zoneName } of timezones ?? []) (zones[zoneName] ??= []).push(isoCode);
}
writeFileSync(resolve(root, "apps/web/src/lib/zone-countries.json"), JSON.stringify(zones));
console.log(`${Object.keys(data).length} countries`);
