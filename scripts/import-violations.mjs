// Import the "HSE Violations Register" into the Disciplinary Action page
// (table disciplinary_records), from "Claude outputs/violations_import.json".
//
//   node scripts/import-violations.mjs --dry-run   # counts only, no writes
//   node scripts/import-violations.mjs             # import
//
// 1. Adds every offender who is not in the employees table yet (matched by
//    employee_code; existing employees are never changed).
// 2. Adds the violations. A record already in the database (same employee,
//    date, type and details) is skipped, so it is safe to re-run.
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const DATA_PATH = join(ROOT, "Claude outputs", "violations_import.json");
const DRY_RUN = process.argv.includes("--dry-run");
const BATCH = 500;

function loadEnv() {
  const env = {};
  for (const line of readFileSync(join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const rows = JSON.parse(readFileSync(DATA_PATH, "utf8"));
console.log(`File: ${rows.length} violations`);

async function withRetry(label, fn) {
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await fn();
    if (!error) return data;
    if (attempt >= 4) throw new Error(`${label}: ${error.message}`);
    console.log(`  ${label} failed (${error.message}) — retrying…`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

async function loadEmployeeIds() {
  const map = new Map();
  for (let from = 0; ; from += 1000) {
    const page = await withRetry("read employees", () =>
      supabase.from("employees").select("id, employee_code").order("employee_code").range(from, from + 999)
    );
    for (const r of page) map.set(String(r.employee_code), r.id);
    if (page.length < 1000) break;
  }
  return map;
}

let ids = await loadEmployeeIds();
console.log(`Database: ${ids.size} employees before import`);

const withId = rows.filter((r) => r.oid);
console.log(`${rows.length - withId.length} violations have no employee ID in the file and are skipped`);
const seen = new Set();
const missing = [];
for (const r of withId) {
  if (ids.has(r.oid) || seen.has(r.oid)) continue;
  seen.add(r.oid);
  missing.push({ employee_code: r.oid, name: r.name, project: r.proj || "", department: r.pos || "" });
}
console.log(`New employees to add: ${missing.length}`);

if (DRY_RUN) {
  console.log("Dry run — nothing written.");
  process.exit(0);
}

for (let i = 0; i < missing.length; i += BATCH) {
  await withRetry("add employees", () =>
    supabase.from("employees").upsert(missing.slice(i, i + BATCH), { onConflict: "employee_code", ignoreDuplicates: true })
  );
}
ids = await loadEmployeeIds();
console.log(`Database: ${ids.size} employees after import`);

// What is already in the table (so a second run adds nothing twice).
const existing = new Set();
for (let from = 0; ; from += 1000) {
  const page = await withRetry("read records", () =>
    supabase.from("disciplinary_records").select("employee_id, date, type, details").order("created_at").range(from, from + 999)
  );
  for (const r of page) existing.add(`${r.employee_id}|${r.date}|${r.type}|${r.details}`);
  if (page.length < 1000) break;
}

const out = [];
for (const r of withId) {
  const employee_id = ids.get(r.oid);
  if (!employee_id) continue;
  const k = `${employee_id}|${r.date}|${r.type}|${r.details}`;
  if (existing.has(k)) continue;
  existing.add(k);
  out.push({ employee_id, type: r.type, violation_category: r.cat || null, date: r.date, details: r.details, attachments: [] });
}
console.log(`Adding ${out.length} violations (${withId.length - out.length} already there or without employee)`);
for (let i = 0; i < out.length; i += BATCH) {
  await withRetry("add violations", () => supabase.from("disciplinary_records").insert(out.slice(i, i + BATCH)));
  process.stdout.write(`\r  ${Math.min(i + BATCH, out.length)}/${out.length}`);
}
console.log("");
const { count } = await supabase.from("disciplinary_records").select("id", { count: "exact", head: true });
console.log(`Done. disciplinary_records now has ${count} rows.`);
