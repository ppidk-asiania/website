#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { universityRowsFromRor } from "../../packages/domain/src/members/universities.ts";
import { getDatabase } from "../../packages/db/src/sql/store.ts";

const { values } = parseArgs({
  options: { file: { type: "string" }, apply: { type: "boolean", default: false } },
});
if (!values.file) {
  console.error("Usage: import-ror-universities.mjs --file <ror-dump.json> [--apply]");
  process.exit(2);
}
const missing = ["DATABASE_URL"].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(2);
}

const db = getDatabase({ url: process.env.DATABASE_URL });

const chapters = await db.collection("chapters").where("active", "==", true).get();
const countries = new Set(chapters.docs.map((doc) => doc.get("countryCode")));
if (countries.size === 0) {
  console.error("No active PPI chapters yet: add them on Organizations → PPI first.");
  process.exit(1);
}

console.log(`Reading ${values.file} for ${countries.size} countries...`);
const items = JSON.parse(readFileSync(values.file, "utf8"));
const rows = items.flatMap((item) => universityRowsFromRor(item, countries));
const perCountry = Object.entries(Object.groupBy(rows, (row) => row.countryCode))
  .map(([code, list]) => `${code} ${list.length}`)
  .sort();
console.log(
  `${items.length} organisations read, ${rows.length} campuses:\n${perCountry.join("\n")}`,
);

if (!values.apply) {
  console.log("Dry run: nothing written. Add --apply to write.");
  process.exit(0);
}

const now = new Date();
const docs = db.collection("universities");
let created = 0;
let kept = 0;
for (let i = 0; i < rows.length; i += 400) {
  const chunk = rows.slice(i, i + 400);
  const refs = chunk.map((row) => docs.doc(row.id));
  const existing = await db.getAll(...refs);
  const batch = db.batch();
  chunk.forEach(({ id: _id, ...row }, j) => {
    const fields = { ...row, source: "ror", status: "approved", updatedAt: now };
    if (existing[j].exists && existing[j].data().version > 1) {
      kept++; // staff corrected it or took it off the list: their change stays
    } else if (existing[j].exists) {
      batch.update(refs[j], fields);
    } else {
      created++;
      batch.set(refs[j], {
        ...fields,
        submittedBy: null,
        mergedInto: null,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        version: 1,
        createdAt: now,
        deletedAt: null,
      });
    }
  });
  await batch.commit();
}
console.log(
  `Done: ${created} new, ${rows.length - created - kept} updated, ${kept} kept as staff left them.`,
);
await db.close();
