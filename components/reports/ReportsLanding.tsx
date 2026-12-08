"use client";

/**
 * Reports → the landing page, drawn to the approved mock-up: eight "Submitted"
 * cards (one per report type, following the project filter), the two banners,
 * and "The Reports" — Daily / Monthly / Incident Report — which open the inner
 * pages. Each card opens the list of that report's submitted records (not a
 * new form), with a "Reports Dashboard" button back here.
 */

import { useReportMonths, useSelectedMonth } from "@/components/table/PageMonth";
import { useObservations } from "@/context/ObservationsContext";
import { useChecklistSubmissions } from "@/context/ChecklistSubmissionContext";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  Flame,
  HardHat,
  Leaf,
  Settings,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useProjectFilter } from "@/context/ProjectFilterContext";

const ORANGE = "#ff6a13";

type CountKey = "obs" | "kpi" | "good" | "sh" | "env" | "tc" | "fire" | "iir";

const CARDS: { key: CountKey; label: string; icon: LucideIcon; href: string }[] = [
  { key: "obs", label: "Daily Observations", icon: ClipboardCheck, href: "/observations?from=reports" },
  { key: "kpi", label: "KPI", icon: ChartColumn, href: "/weekly-kpi?from=reports&tab=details" },
  { key: "good", label: "Good Practice", icon: ThumbsUp, href: "/observations?from=reports&type=Good%20Practice" },
  { key: "sh", label: "Health & Safety Checklist", icon: HardHat, href: "/my-checklists?from=reports&type=safetyHealth" },
  { key: "env", label: "Environmental Checklist", icon: Leaf, href: "/my-checklists?from=reports&type=environmental" },
  { key: "tc", label: "Testing & Commissioning / Energization", icon: Settings, href: "/my-checklists?from=reports&type=tcEnergization" },
  { key: "fire", label: "Fire Assessment Checklist", icon: Flame, href: "/my-checklists?from=reports&type=fireAssessment" },
  { key: "iir", label: "Incident Investigation Report (IIR)", icon: FileSearch, href: "/iir?from=reports" },
];

const REPORTS: { label: string; icon: LucideIcon; tab?: "daily" | "monthly"; href?: string; fill: number }[] = [
  { label: "Daily", icon: CalendarDays, tab: "daily", fill: 0.66 },
  { label: "Monthly", icon: ClipboardList, tab: "monthly", fill: 0.68 },
  { label: "Incident Report", icon: FileSearch, href: "/iir?from=reports", fill: 0.75 },
];

const DATE_COLUMN: Record<string, string> = {
  observations: "created_at",
  daily_kpi_records: "date",
  checklist_submissions: "inspection_date",
  iir_reports: "incident_date",
};

/** Count of one table's rows, narrowed to the selected project. */
async function countRows(table: string, project: string, month: string, extra?: (q: any) => any): Promise<number> { // eslint-disable-line @typescript-eslint/no-explicit-any
  let q = supabase.from(table).select("id", { count: "exact", head: true });
  if (project) q = q.eq("project_name", project);
  if (month) {
    const [y, m] = month.split("-").map(Number);
    const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
    const days = [`${month}-01`, `${next}-01`];
    // Timestamps by the local month, as the tables show them.
    const times = [new Date(y, m - 1, 1).toISOString(), new Date(y, m, 1).toISOString()];
    const col = DATE_COLUMN[table];
    if (table === "observations") q = q.gte(col, times[0]).lt(col, times[1]);
    else if (table === "iir_reports")
      // An IIR without an incident date counts in the month it was filed (as in its list).
      q = q.or(`and(${col}.gte.${days[0]},${col}.lt.${days[1]}),and(${col}.is.null,created_at.gte.${times[0]},created_at.lt.${times[1]})`);
    else q = q.gte(col, days[0]).lt(col, days[1]);
  }
  if (extra) q = extra(q);
  const { count } = await q;
  return count ?? 0;
}

function useReportCounts() {
  const { project } = useProjectFilter();
  const month = useSelectedMonth();
  const { observations } = useObservations();
  const { submissions } = useChecklistSubmissions();
  useReportMonths(useMemo(() => [...observations.map((o) => o.createdAt), ...submissions.map((s) => s.inspectionDate)], [observations, submissions]));
  const [counts, setCounts] = useState<Partial<Record<CountKey, number>>>({});
  useEffect(() => {
    let active = true;
    const jobs: [CountKey, Promise<number>][] = [
      ["obs", countRows("observations", project, month, (q) => q.neq("observation_type", "Good Practice"))],
      ["good", countRows("observations", project, month, (q) => q.eq("observation_type", "Good Practice"))],
      ["kpi", countRows("daily_kpi_records", project, month)],
      ["sh", countRows("checklist_submissions", project, month, (q) => q.eq("template_key", "safetyHealth"))],
      ["env", countRows("checklist_submissions", project, month, (q) => q.eq("template_key", "environmental"))],
      ["tc", countRows("checklist_submissions", project, month, (q) => q.eq("template_key", "tcEnergization"))],
      ["fire", countRows("checklist_submissions", project, month, (q) => q.eq("template_key", "fireAssessment"))],
      ["iir", countRows("iir_reports", project, month)],
    ];
    Promise.all(jobs.map(([k, p]) => p.then((n) => [k, n] as const).catch(() => [k, 0] as const))).then((rows) => {
      if (active) setCounts(Object.fromEntries(rows));
    });
    return () => {
      active = false;
    };
  }, [project, month]);
  return counts;
}

/** Small orange heartbeat line, as in the mock-up. */
function Pulse() {
  return (
    <svg viewBox="0 0 48 20" className="h-5 w-12 shrink-0" aria-hidden>
      <path d="M1 13 H10 L15 5 L21 16 L27 7 L32 13 H47" fill="none" stroke={ORANGE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Bar({ fill }: { fill: number }) {
  return (
    <span className="block h-[5px] w-full overflow-hidden rounded-full bg-white/10">
      <span className="block h-full rounded-full" style={{ width: `${Math.round(fill * 100)}%`, background: `linear-gradient(90deg, ${ORANGE}, #ff9a4d)` }} />
    </span>
  );
}

export default function ReportsLanding({ onOpen }: { onOpen: (tab: "daily" | "monthly") => void }) {
  const counts = useReportCounts();
  const month = useSelectedMonth();
  const max = Math.max(1, ...Object.values(counts).map((n) => n ?? 0));

  return (
    <div className="space-y-6 text-white">
      {/* Submitted cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c) => {
          const n = counts[c.key];
          return (
            <Link
              key={c.key}
              href={month ? `${c.href}&month=${month}` : c.href}
              className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-[#141414] px-4 py-4 transition hover:border-[#ff6a13]/70 hover:shadow-[0_0_18px_rgba(255,106,19,0.25)]"
            >
              <c.icon className="h-9 w-9 shrink-0 text-white" strokeWidth={1.6} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-tight">{c.label}</p>
                <div className="mt-2 w-3/4">
                  <Bar fill={n == null ? 0 : Math.max(0.12, Math.min(1, Math.log10(n + 1) / Math.log10(max + 1)))} />
                </div>
              </div>
              <span className="h-10 w-px shrink-0 bg-white/20" />
              <div className="shrink-0 text-start">
                <p className="text-[26px] font-extrabold leading-none tabular-nums">{n == null ? "…" : n.toLocaleString()}</p>
                <p className="mt-1 text-[11.5px] text-white/80">Submitted</p>
              </div>
              <Pulse />
            </Link>
          );
        })}
      </div>

      {/* Banners */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="relative h-56 overflow-hidden rounded-2xl border-2 border-white/80 bg-[#111]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/m-hero.webp"
            alt=""
            className="absolute inset-y-0 right-0 h-full w-[68%] object-cover"
            style={{ maskImage: "linear-gradient(to right, transparent, #000 35%)", WebkitMaskImage: "linear-gradient(to right, transparent, #000 35%)" }}
          />
          <div className="relative flex h-full flex-col justify-center px-7">
            <div className="flex gap-4">
              <span className="w-[6px] rounded-full" style={{ background: ORANGE }} />
              <div>
                <p className="text-[40px] font-black leading-[0.95] tracking-tight">HSE</p>
                <p className="text-[40px] font-black leading-[0.95] tracking-tight" style={{ color: ORANGE }}>
                  REPORTING
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-[45%] text-[16px] leading-snug text-white/95">Report. Monitor. Improve Workplace Safety.</p>
          </div>
        </section>
        <section className="relative h-56 overflow-hidden rounded-2xl border-2 border-white/80 bg-[#111]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/m-helmet.webp"
            alt=""
            className="absolute inset-y-0 right-0 h-full w-[55%] object-cover"
            style={{ maskImage: "linear-gradient(to right, transparent, #000 35%)", WebkitMaskImage: "linear-gradient(to right, transparent, #000 35%)" }}
          />
          <div className="relative flex h-full flex-col justify-center px-7">
            <div className="flex gap-4">
              <span className="w-[6px] rounded-full" style={{ background: ORANGE }} />
              <p className="text-[38px] font-black leading-[1.05] tracking-tight">
                Keep Your
                <br />
                Site Safe
              </p>
            </div>
            <p className="mt-4 max-w-[50%] text-[16px] leading-snug text-white/95">Report incidents on time and stay compliant.</p>
          </div>
        </section>
      </div>

      {/* The Reports */}
      <div className="flex items-center gap-5 pt-2">
        <span className="h-[3px] flex-1 rounded-full" style={{ background: ORANGE }} />
        <h2 className="text-[28px] font-extrabold">The Reports</h2>
        <span className="h-[3px] flex-1 rounded-full" style={{ background: ORANGE }} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {REPORTS.map((r) => {
          const inner = (
            <>
              <div className="flex items-center gap-4">
                <r.icon className="h-12 w-12 shrink-0" strokeWidth={1.6} />
                <span className="h-10 w-[3px] rounded-full" style={{ background: ORANGE }} />
                <span className="text-[26px] font-extrabold">{r.label}</span>
                <span className="ms-auto">
                  <Pulse />
                </span>
              </div>
              <div className="mt-5">
                <Bar fill={r.fill} />
              </div>
            </>
          );
          const cls =
            "block w-full rounded-2xl border border-white/15 bg-[#141414] px-6 py-6 text-start transition hover:border-[#ff6a13]/80 hover:shadow-[0_0_22px_rgba(255,106,19,0.3)]";
          return r.tab ? (
            <button key={r.label} type="button" onClick={() => onOpen(r.tab!)} className={cls}>
              {inner}
            </button>
          ) : (
            <Link key={r.label} href={r.href!} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
