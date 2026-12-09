"use client";

/**
 * Data for the live "Project City" screen (app/live). Re-reads a small set of
 * columns every POLL_MS and reports which events are new since the last read,
 * so the screen can animate them as they happen.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { getProjectLocation } from "@/lib/projectLocations";
import { projectName } from "@/lib/projectNames";

const POLL_MS = 20_000;
const DAY_MS = 86_400_000;
/** Saudi Arabia is UTC+3 all year. */
const KSA_OFFSET_MS = 3 * 3_600_000;

export type Region = "Riyadh" | "Western Region" | "Amaala";
export type Tone = "good" | "info" | "warn" | "alert";

export interface LiveEvent {
  id: string;
  project: string;
  at: string;
  kind: "checklist" | "observation" | "good" | "permit" | "lsr" | "incident" | "closed";
  title: string;
  detail: string;
  tone: Tone;
}

export interface LiveProject {
  name: string;
  region: Region;
  /** Checklists + observations + permits this month: how tall the building is. */
  reportsThisMonth: number;
  reportsToday: number;
  openObservations: number;
  /** Days since the last recordable injury on this project (null = none on record). */
  daysSafe: number | null;
  /** "alert" = injury in the last 24 h, "warn" = LSR / near miss in 24 h or open observations. */
  status: "ok" | "warn" | "alert";
  lastActivity: string | null;
  /** All-time totals (live_project_totals); null until they load. */
  totals: ProjectTotals | null;
  /** People on the employee roster (live_manpower). */
  manpower: { staff: number; hse: number };
}

export interface ProjectTotals {
  observations: number;
  goodPractices: number;
  incidents: number;
  injuries: number;
  lsr: number;
  permits: number;
  safeHours: number;
}

export interface LiveCity {
  loading: boolean;
  error: string;
  projects: LiveProject[];
  events: LiveEvent[];
  /** Events that appeared since the previous read (empty on the first read). */
  fresh: LiveEvent[];
  today: { reports: number; observations: number; good: number; lsr: number; incidents: number; permits: number };
  daysSinceLti: number | null;
  /** Every project's roster together. Supplier manpower isn't recorded anywhere yet. */
  manpower: { staff: number; hse: number };
  updatedAt: Date | null;
}

const CHECKLIST_TITLES: Record<string, string> = {
  safetyHealth: "Health & Safety Checklist",
  environmental: "Environmental Checklist",
  fireAssessment: "Fire Assessment Checklist",
  tcEnergization: "T&C and Energization Checklist",
};
const RECORDABLE = ["Recordable Injury", "Medical Treatment Case", "Restricted Work Case", "Lost Time Incident", "Lost Time Injury", "Fatality"];
const LTI = ["lost time incident", "lost time injury", "lti"];
/** Incident categories that are reported on the ticker but don't stop the screen. */
const MINOR = ["LSR Violation", "Near Miss"];

/** Midnight in Saudi time, as a UTC Date. */
function ksaDayStart(now = new Date(), daysBack = 0) {
  const k = new Date(now.getTime() + KSA_OFFSET_MS);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - daysBack) - KSA_OFFSET_MS);
}
function ksaMonthStart(now = new Date()) {
  const k = new Date(now.getTime() + KSA_OFFSET_MS);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - KSA_OFFSET_MS);
}
function daysSince(iso: string | null, now: Date) {
  if (!iso) return null;
  const d = ksaDayStart(new Date(iso));
  return Math.max(0, Math.round((ksaDayStart(now).getTime() - d.getTime()) / DAY_MS));
}

export function regionOf(project: string): Region {
  const loc = getProjectLocation(project);
  if (!loc) return "Riyadh";
  if (loc.lng < 37.5) return "Amaala";
  if (loc.lng > 44) return "Riyadh";
  return "Western Region";
}

type Row = Record<string, string | number | null>;
const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

async function read(): Promise<Omit<LiveCity, "loading" | "error" | "fresh" | "updatedAt" | "manpower">> {
  const now = new Date();
  const month = ksaMonthStart(now).toISOString();
  const today = ksaDayStart(now).getTime();
  const week = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const activeSince = new Date(now.getTime() - 90 * DAY_MS).toISOString();

  const [chk, obs, open, inc, rec, pmt, active] = await Promise.all([
    supabase.from("checklist_submissions").select("id,template_key,project_name,grand_pct,created_at").gte("created_at", month).order("created_at", { ascending: false }).limit(3000),
    supabase.from("observations").select("id,project_name,observation_type,observation_type_other,status,created_at").gte("created_at", month).order("created_at", { ascending: false }).limit(3000),
    supabase.from("observations").select("id,project_name").eq("status", "Open").limit(1000),
    supabase.from("incidents").select("id,project_name,incident_category,classification,incident_date,created_at").or(`created_at.gte.${week},incident_date.gte.${week}`).limit(1000),
    supabase.from("incidents").select("project_name,incident_category,classification,incident_date").or(`incident_category.in.(${RECORDABLE.map((r) => `"${r}"`).join(",")}),classification.ilike.*lost time*`).limit(2000),
    supabase.from("permits").select("id,project_name,permit_type,permit_type_other,created_at").gte("created_at", month).limit(1000),
    supabase.from("checklist_submissions").select("project_name").gte("created_at", activeSince).limit(5000),
  ]);
  const err = [chk, obs, open, inc, rec, pmt, active].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const rows = (r: { data: unknown }) => (r.data ?? []) as Row[];
  const events: LiveEvent[] = [];
  for (const r of rows(chk)) {
    const pct = Number(r.grand_pct);
    events.push({
      id: "c" + s(r.id),
      project: projectName(s(r.project_name)),
      at: s(r.created_at),
      kind: "checklist",
      title: CHECKLIST_TITLES[s(r.template_key)] ?? "Checklist",
      detail: Number.isFinite(pct) && pct > 0 ? `Score ${Math.round(pct)}%` : "Submitted",
      tone: "info",
    });
  }
  for (const r of rows(obs)) {
    const good = s(r.observation_type) === "Good Practice" || s(r.status) === "Good Practice";
    const type = s(r.observation_type) === "Others" && r.observation_type_other ? s(r.observation_type_other) : s(r.observation_type);
    events.push({
      id: "o" + s(r.id),
      project: projectName(s(r.project_name)),
      at: s(r.created_at),
      kind: good ? "good" : "observation",
      title: good ? "Good Practice" : "Observation",
      detail: good ? "Recognised on site" : type || "Reported",
      tone: good ? "good" : s(r.status) === "Open" ? "warn" : "info",
    });
  }
  for (const r of rows(pmt)) {
    events.push({
      id: "p" + s(r.id),
      project: projectName(s(r.project_name)),
      at: s(r.created_at),
      kind: "permit",
      title: "Permit to Work",
      detail: (s(r.permit_type) === "Others" && s(r.permit_type_other)) || s(r.permit_type) || "Issued",
      tone: "info",
    });
  }
  for (const r of rows(inc)) {
    const cat = s(r.incident_category) || "Incident";
    const minor = MINOR.includes(cat);
    events.push({
      id: "i" + s(r.id),
      project: projectName(s(r.project_name)),
      // Imported history has an old incident date: show it when it happened.
      at: s(r.incident_date) && s(r.incident_date) < s(r.created_at) ? s(r.incident_date) : s(r.created_at),
      kind: cat === "LSR Violation" ? "lsr" : "incident",
      title: cat,
      detail: s(r.classification) && s(r.classification) !== cat ? s(r.classification) : "",
      tone: minor ? "warn" : "alert",
    });
  }
  events.sort((a, b) => (a.at < b.at ? 1 : -1));

  // ---- Projects: any project with checklists in the last 90 days, or activity this month.
  const names = new Set<string>();
  for (const r of rows(active)) names.add(projectName(s(r.project_name)));
  for (const e of events) names.add(e.project);
  names.delete("");

  const openBy = new Map<string, number>();
  for (const r of rows(open)) {
    const p = projectName(s(r.project_name));
    openBy.set(p, (openBy.get(p) ?? 0) + 1);
  }
  const lastRecordable = new Map<string, string>();
  let lastLti: string | null = null;
  for (const r of rows(rec)) {
    const p = projectName(s(r.project_name));
    const d = s(r.incident_date);
    if (!d) continue;
    if ((lastRecordable.get(p) ?? "") < d) lastRecordable.set(p, d);
    const isLti = [s(r.incident_category), s(r.classification)].some((v) => LTI.includes(v.trim().toLowerCase()));
    if (isLti && (!lastLti || d > lastLti)) lastLti = d;
  }

  const dayAgo = now.getTime() - DAY_MS;
  const projects: LiveProject[] = Array.from(names).map((name) => {
    const mine = events.filter((e) => e.project === name);
    const recent = mine.filter((e) => new Date(e.at).getTime() >= dayAgo);
    const openObs = openBy.get(name) ?? 0;
    const status: LiveProject["status"] = recent.some((e) => e.tone === "alert")
      ? "alert"
      : recent.some((e) => e.kind === "lsr" || e.tone === "warn") || openObs > 0
        ? "warn"
        : "ok";
    const reports = mine.filter((e) => e.kind === "checklist" || e.kind === "observation" || e.kind === "good" || e.kind === "permit");
    return {
      name,
      region: regionOf(name),
      reportsThisMonth: reports.filter((e) => e.at >= month).length,
      reportsToday: reports.filter((e) => new Date(e.at).getTime() >= today).length,
      openObservations: openObs,
      daysSafe: daysSince(lastRecordable.get(name) ?? null, now),
      status,
      lastActivity: mine[0]?.at ?? null,
      totals: null,
      manpower: { staff: 0, hse: 0 },
    };
  });
  projects.sort((a, b) => a.name.localeCompare(b.name));

  const todays = events.filter((e) => new Date(e.at).getTime() >= today);
  return {
    projects,
    events: events.slice(0, 60),
    today: {
      reports: todays.filter((e) => e.kind === "checklist").length,
      observations: todays.filter((e) => e.kind === "observation").length,
      good: todays.filter((e) => e.kind === "good").length,
      lsr: todays.filter((e) => e.kind === "lsr").length,
      incidents: todays.filter((e) => e.kind === "incident").length,
      permits: todays.filter((e) => e.kind === "permit").length,
    },
    daysSinceLti: daysSince(lastLti, now),
  };
}

const TOTALS_MS = 60_000;
const key = (n: string) => n.trim().toLowerCase();

/** Project totals and roster manpower, keyed by lower-case project name. */
async function readTotals() {
  const [t, m] = await Promise.all([supabase.rpc("live_project_totals"), supabase.rpc("live_manpower")]);
  const totals = new Map<string, ProjectTotals>();
  for (const r of (t.data ?? []) as Record<string, string | number>[]) {
    const k = key(projectName(String(r.project_name ?? "")));
    if (!k) continue;
    const o = totals.get(k) ?? { observations: 0, goodPractices: 0, incidents: 0, injuries: 0, lsr: 0, permits: 0, safeHours: 0 };
    o.observations += Number(r.observations) || 0;
    o.goodPractices += Number(r.good_practices) || 0;
    o.incidents += Number(r.incidents) || 0;
    o.injuries += Number(r.injuries) || 0;
    o.lsr += Number(r.lsr) || 0;
    o.permits += Number(r.permits) || 0;
    o.safeHours += Number(r.safe_hours) || 0;
    totals.set(k, o);
  }
  const manpower = new Map<string, { staff: number; hse: number }>();
  for (const r of (m.data ?? []) as Record<string, string | number>[]) {
    const k = key(projectName(String(r.project ?? "")));
    if (!k) continue;
    const o = manpower.get(k) ?? { staff: 0, hse: 0 };
    o.staff += Number(r.staff) || 0;
    o.hse += Number(r.hse) || 0;
    manpower.set(k, o);
  }
  return { totals, manpower };
}

export function useLiveCity(): LiveCity {
  const [extra, setExtra] = useState<Awaited<ReturnType<typeof readTotals>> | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => readTotals().then((x) => alive && setExtra(x), () => undefined);
    load();
    const t = setInterval(load, TOTALS_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const base = useLiveCityBase();
  return useMemo(() => {
    const projects = base.projects.map((p) => ({
      ...p,
      totals: extra?.totals.get(key(p.name)) ?? null,
      manpower: extra?.manpower.get(key(p.name)) ?? { staff: 0, hse: 0 },
    }));
    const manpower = { staff: 0, hse: 0 };
    extra?.manpower.forEach((m) => {
      manpower.staff += m.staff;
      manpower.hse += m.hse;
    });
    return { ...base, projects, manpower };
  }, [base, extra]);
}

function useLiveCityBase(): LiveCity {
  const [state, setState] = useState<LiveCity>({
    loading: true,
    error: "",
    projects: [],
    events: [],
    fresh: [],
    today: { reports: 0, observations: 0, good: 0, lsr: 0, incidents: 0, permits: 0 },
    daysSinceLti: null,
    manpower: { staff: 0, hse: 0 },
    updatedAt: null,
  });
  const seen = useRef<Set<string> | null>(null);
  const openBefore = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const data = await read();
        if (!alive) return;
        const first = seen.current === null;
        const fresh = first ? [] : data.events.filter((e) => !seen.current!.has(e.id));
        // An open observation that disappears was closed out on site.
        if (!first) {
          for (const p of data.projects) {
            const before = openBefore.current.get(p.name) ?? 0;
            if (p.openObservations < before)
              fresh.push({
                id: `x${p.name}${Date.now()}`,
                project: p.name,
                at: new Date().toISOString(),
                kind: "closed",
                title: "Observation closed",
                detail: `${before - p.openObservations} closed out`,
                tone: "good",
              });
          }
        }
        openBefore.current = new Map(data.projects.map((p) => [p.name, p.openObservations]));
        seen.current = new Set(data.events.map((e) => e.id));
        setState({ ...data, manpower: { staff: 0, hse: 0 }, loading: false, error: "", fresh, updatedAt: new Date() });
      } catch (e) {
        if (alive) setState((st) => ({ ...st, loading: false, error: e instanceof Error ? e.message : "Could not load", fresh: [] }));
      }
    };
    load();
    const t = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return state;
}
