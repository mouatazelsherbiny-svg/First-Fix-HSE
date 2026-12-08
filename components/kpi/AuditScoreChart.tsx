"use client";

/**
 * KPI's Dashboard → score per project: the average of its four Monthly
 * reports (Reports → Monthly: Safety & Health, Environmental, Fire Assessment,
 * T&C Energization). Each report counts once, however many times it was
 * submitted; one the project never submitted is left out. Best first, against the 70% target
 * (dashed green line). Below 50% the bar is red. Full width, about 8 projects
 * in view and the rest by scrolling.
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

/** The four Monthly reports. */
const REPORTS: Record<string, string> = {
  safetyHealth: "Safety & Health",
  environmental: "Environmental",
  fireAssessment: "Fire Assessment",
  tcEnergization: "T&C / Energization",
};

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

interface MonthlyResult {
  projectName: string;
  template: string;
  date: string | null;
  pct: number;
}

export default function AuditScoreChart() {
  const [results, setResults] = useState<MonthlyResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchAllRows<any>("checklist_submissions", (q) =>
      q.select("id,project_name,template_key,inspection_date,grand_scored,grand_possible,grand_pct").order("id")
    )
      .then(
        (rows) =>
          active &&
          setResults(
            rows
              .map((r) => ({
                projectName: String(r.project_name ?? "").trim(),
                template: String(r.template_key ?? ""),
                date: (r.inspection_date ?? null) as string | null,
                // Exact result of the report (scored / possible); fall back to the saved %.
                pct: Number(r.grand_possible) > 0 ? (Number(r.grand_scored) / Number(r.grand_possible)) * 100 : Number(r.grand_pct),
              }))
              .filter((r) => r.projectName && REPORTS[r.template] && Number.isFinite(r.pct))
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
    (r) => r.date
  );
  const target = TARGET;
  const rows = useMemo(() => {
    const by = new Map<string, Map<string, number[]>>();
    for (const r of scoped) {
      const reports = by.get(r.projectName) ?? new Map<string, number[]>();
      reports.set(r.template, [...(reports.get(r.template) ?? []), r.pct]);
      by.set(r.projectName, reports);
    }
    return Array.from(by, ([name, reports]) => {
      const scores = Object.keys(REPORTS).flatMap((k) => (reports.has(k) ? [{ label: REPORTS[k], pct: mean(reports.get(k)!) }] : []));
      return { name, scores, pct: Math.round(mean(scores.map((x) => x.pct)) * 100) / 100 };
    }).sort((a, b) => b.pct - a.pct);
  }, [scoped]);

  const max = Math.max(80, Math.ceil(Math.max(target, ...rows.map((r) => r.pct)) / 10) * 10);

  return (
    <KpiPanel title="Monthly Reports Score" subtitle={`Per Project · average of the four Monthly reports · target ${target}%`}>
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
                        {Object.values(REPORTS).map((label) => {
                          const score = row.scores.find((x) => x.label === label);
                          return (
                            <p key={label} className="flex justify-between gap-6 text-white/75">
                              {label} <span className="tabular-nums">{score ? `${score.pct.toFixed(2)}%` : "—"}</span>
                            </p>
                          );
                        })}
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
