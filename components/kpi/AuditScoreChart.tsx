"use client";

/**
 * KPI's Dashboard → score per project, worked out like the company's "Monthly
 * Performance" sheet. A month's score is the average of its Monthly reports:
 * Safety & Health, Environmental and Fire Assessment always count (0% when not
 * submitted); T&C / Energization counts only when submitted. Over several
 * months: the average of the months the project reported in. Best first,
 * against the 70% target (dashed green line). Below 50% the bar is red. Full
 * width, about 8 projects in view and the rest by scrolling.
 */

import { useMonthScoped } from "@/components/table/PageMonth";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { KpiPanel } from "@/components/kpi/KpiDashboard";
import { useProjectScoped } from "@/context/ProjectFilterContext";
import { fetchAllRows } from "@/lib/supabaseClient";

const ROW = 46;
const IN_VIEW = 8;
const RED_BELOW = 50;
const TARGET = 70;

/** The Monthly reports. */
const REPORTS: Record<string, string> = {
  safetyHealth: "Safety & Health",
  environmental: "Environmental",
  fireAssessment: "Fire Assessment",
  tcEnergization: "T&C / Energization",
};
/** Counted only in the months it was submitted; the others are required. */
const OPTIONAL = "tcEnergization";

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

interface MonthlyResult {
  projectName: string;
  template: string;
  /** The month it is for ("2026-10"). */
  month: string;
  pct: number;
}

export default function AuditScoreChart() {
  const [results, setResults] = useState<MonthlyResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchAllRows<any>("checklist_submissions", (q) =>
      q.select("id,project_name,template_key,inspection_date,report_month,grand_scored,grand_possible,grand_pct").order("id")
    )
      .then(
        (rows) =>
          active &&
          setResults(
            rows
              .map((r) => ({
                projectName: String(r.project_name ?? "").trim(),
                template: String(r.template_key ?? ""),
                month: String(r.report_month ?? r.inspection_date ?? "").slice(0, 7),
                // Exact result of the report (scored / possible); fall back to the saved %.
                pct: Number(r.grand_possible) > 0 ? (Number(r.grand_scored) / Number(r.grand_possible)) * 100 : Number(r.grand_pct),
              }))
              .filter((r) => r.projectName && r.month && REPORTS[r.template] && Number.isFinite(r.pct))
          )
      )
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const scoped = useMonthScoped(
    useProjectScoped(results, (r) => r.projectName),
    (r) => `${r.month}-01`
  );
  const target = TARGET;
  const rows = useMemo(() => {
    // project → month → report → results
    const by = new Map<string, Map<string, Map<string, number[]>>>();
    for (const r of scoped) {
      const months = by.get(r.projectName) ?? new Map<string, Map<string, number[]>>();
      const reports = months.get(r.month) ?? new Map<string, number[]>();
      reports.set(r.template, [...(reports.get(r.template) ?? []), r.pct]);
      months.set(r.month, reports);
      by.set(r.projectName, months);
    }
    return Array.from(by, ([name, monthMap]) => {
      // Per month, each report's result; a required one that is missing is 0.
      const months = Array.from(monthMap.values()).map((reports) =>
        Object.keys(REPORTS).flatMap((key) => (reports.has(key) ? [{ key, pct: mean(reports.get(key)!) }] : key === OPTIONAL ? [] : [{ key, pct: 0 }]))
      );
      const scores = Object.keys(REPORTS).map((key) => {
        const v = months.flatMap((m) => m.filter((x) => x.key === key).map((x) => x.pct));
        return { key, pct: v.length ? mean(v) : null, submitted: Array.from(monthMap.values()).filter((m) => m.has(key)).length };
      });
      return { name, scores, months: months.length, pct: Math.round(mean(months.map((m) => mean(m.map((x) => x.pct)))) * 100) / 100 };
    }).sort((a, b) => b.pct - a.pct);
  }, [scoped]);

  const max = Math.max(80, Math.ceil(Math.max(target, ...rows.map((r) => r.pct)) / 10) * 10);

  return (
    <KpiPanel title="Monthly Reports Score" subtitle={`Per Project · average of the Monthly reports, a missing one counts 0% (T&C only if submitted) · target ${target}%`}>
      {loading ? (
        <p className="py-12 text-center text-sm text-white/50">Loading…</p>
      ) : !rows.length ? (
        <p className="py-12 text-center text-sm text-white/50">No Monthly reports for this selection yet.</p>
      ) : (
        <div className="overflow-y-auto pe-1" style={{ maxHeight: IN_VIEW * ROW + 40 }}>
          <div style={{ height: rows.length * ROW + 40 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 64, left: 0, bottom: 4 }} barCategoryGap={12}>
                <defs>
                  <linearGradient id="auditGold" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#b8860b" />
                    <stop offset="100%" stopColor="#ffd000" />
                  </linearGradient>
                  <linearGradient id="auditRed" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#b80000" />
                    <stop offset="100%" stopColor="#ff1a1a" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  orientation="top"
                  domain={[0, max]}
                  ticks={Array.from({ length: max / 10 + 1 }, (_, i) => i * 10)}
                  tickFormatter={(v: number) => `${v.toFixed(2)}%`}
                  tick={{ fontSize: 11, fill: "#a1a1aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#d4d4d8" }} axisLine={{ stroke: "rgba(255,255,255,0.15)" }} tickLine={false} width={130} interval={0} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.06)" }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
                    if (!active || !row) return null;
                    return (
                      <div className="rounded-[10px] border border-white/10 bg-[#18181b] px-3 py-2 text-xs text-white">
                        <p className="mb-1 font-semibold">{row.name}</p>
                        {row.scores.map((x) => (
                          <p key={x.key} className="flex justify-between gap-6 text-white/75">
                            {REPORTS[x.key]}
                            <span className="tabular-nums">
                              {x.pct == null ? "N/A" : x.submitted === 0 ? "Not submitted (0%)" : `${x.pct.toFixed(2)}%${row.months > 1 ? ` · ${x.submitted}/${row.months} months` : ""}`}
                            </span>
                          </p>
                        ))}
                        <p className="mt-1 flex justify-between gap-6 border-t border-white/15 pt-1 font-bold">
                          Average <span className="tabular-nums">{row.pct.toFixed(2)}%</span>
                        </p>
                      </div>
                    );
                  }}
                />
                <ReferenceLine x={target} stroke="#84cc16" strokeDasharray="6 4" strokeWidth={2} />
                <Bar dataKey="pct" radius={[0, 3, 3, 0]} barSize={22} isAnimationActive={false}>
                  {rows.map((r) => (
                    <Cell
                      key={r.name}
                      fill={r.pct < RED_BELOW ? "url(#auditRed)" : "url(#auditGold)"}
                      style={{ filter: `drop-shadow(0 0 6px ${r.pct < RED_BELOW ? "rgba(255,26,26,0.45)" : "rgba(255,208,0,0.35)"})` }}
                    />
                  ))}
                  <LabelList dataKey="pct" position="right" fontSize={11} fontWeight={700} fill="#f4f4f5" formatter={(v: unknown) => `${Number(v).toFixed(2)}%`} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </KpiPanel>
  );
}
