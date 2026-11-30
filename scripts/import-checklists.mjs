// Import the monthly HSE checklists (H&S, Environmental, Fire Assessment,
// T&C and Energization) parsed from the OneDrive Excel files into
// checklist_submissions. Source: "Claude outputs/checklists_import.json".
//
//   node scripts/import-checklists.mjs --dry-run   # counts only, no writes
//   node scripts/import-checklists.mjs             # import
//
// A report that is already in the table (same type + project + inspection
// date) is skipped, so it is safe to run again.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const DATA_PATH = join(ROOT, "Claude outputs", "checklists_import.json");
const DRY_RUN = process.argv.includes("--dry-run");
const ADMIN_ID = "418eb11b-cf51-4f22-90df-e9c22e6a570b"; // mouatazelsherbiny@gmail.com
const BATCH = 50;

const env = {};
for (const line of readFileSync(join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const data = JSON.parse(readFileSync(DATA_PATH, "utf8"));
console.log(`File: ${data.length} monthly reports`);

const key = (r) => `${r.template_key}|${r.project_name}|${r.inspection_date}`;
const existing = new Set();
for (let from = 0; ; from += 1000) {
  const { data: rows, error } = await supabase
    .from("checklist_submissions")
    .select("template_key, project_name, inspection_date")
    .order("id")
    .range(from, from + 999);
  if (error) throw new Error(`read existing: ${error.message}`);
  for (const r of rows) existing.add(key(r));
  if (rows.length < 1000) break;
}
console.log(`Database: ${existing.size} reports before import`);

const toAdd = data
  .filter((r) => !existing.has(key(r)))
  .map(({ _source, _month, ...r }) => ({ ...r, created_by: ADMIN_ID }));
console.log(`New reports to add: ${toAdd.length} (skipping ${data.length - toAdd.length} already there)`);

if (DRY_RUN) {
  console.log("Dry run — nothing written.");
  process.exit(0);
}

for (let i = 0; i < toAdd.length; i += BATCH) {
  const chunk = toAdd.slice(i, i + BATCH);
  for (let attempt = 1; ; attempt++) {
    const { error } = await supabase.from("checklist_submissions").insert(chunk);
    if (!error) break;
    if (attempt >= 4) throw new Error(`insert: ${error.message}`);
    console.log(`  insert failed (${error.message}) — retrying…`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  process.stdout.write(`\r  reports ${Math.min(i + BATCH, toAdd.length)}/${toAdd.length}`);
}
console.log("");

const { count } = await supabase.from("checklist_submissions").select("id", { count: "exact", head: true });
console.log(`Done. checklist_submissions now has ${count} rows.`);
