"use client";

/**
 * HSE Performance (every approved user; delete is admin only) — summary of the Weekly Performance Reports, drawn like HSE Audit →
 * Audit Summary: headline cards, performance score per project (H&S and
 * Environmental, latest report per project), the overall score ring, a
 * written summary, then every report with Edit / Word / PDF.
 */

import { useMonthScoped } from "@/components/table/PageMonth";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CalendarDays,
  ChartColumnIncreasing,
  ClipboardList,
  Eye,
  FileDown,
  FileText,
  Gauge,
  Layers,
  Leaf,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Target,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ProtectedRoute from "@/components/ProtectedRoute";
import SummaryCards from "@/components/SummaryCards";
import ExportExcelButton from "@/components/ExportExcelButton";
import PageTitle from "@/components/PageTitle";
import { BrandMark } from "@/components/Sidebar";
import { CHART_TITLE, DarkPanel, SEARCH_INPUT, TABLE_TITLE, TD, TH, TH_ROW, TR } from "@/components/charts/InjuryStyle";
import { Bullet, ENV_COLOR, HS_COLOR, MiniScore, ScoreRing, pct } from "@/components/hseAudit/SummaryWidgets";
import { useProjectScoped } from "@/context/ProjectFilterContext";
import { useAuth } from "@/context/AuthContext";
import { fetchAllRows, supabase } from "@/lib/supabaseClient";
import { ENV_ITEMS, HS_ITEMS, RATING_STYLE, formatDate, itemsFor, type Rating } from "@/lib/hseAudit";
import { PERFORMANCE_LIST_COLUMNS, REPORT_TITLE, mapPerformance, overallClass, performanceScores, weekLabel, type HsePerformance } from "@/lib/hsePerformance";
import { exportPerformanceWord } from "@/lib/hsePerformanceWord";
import { useProfileNames } from "@/lib/profileNames";

export default function HsePerformancePage() {
  return (
    <ProtectedRoute>
      <>
        <PerformanceDashboard />
      </>
    </ProtectedRoute>
  );
}

function RatingPill({ r }: { r: Rating }) {
  if (!r) return <span className="text-white/40">—</span>;
  return (
    <span className="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: RATING_STYLE[r].bg, color: RATING_STYLE[r].fg }}>
      {r}
    </span>
  );
}

/** A score % in a box coloured by the 11.1 performance classification (label on hover). */
function OverallChip({ value }: { value: number | null }) {
  const band = overallClass(value);
  return (
    <span
      title={band?.label}
      className="inline-flex min-w-[76px] justify-center rounded-lg px-3 py-1.5 text-sm font-bold tabular-nums"
      style={band ? { background: band.color, color: band.text } : { background: "rgba(255,255,255,0.08)", color: "#fff" }}
    >
      {value == null ? "—" : `${value.toFixed(1)}%`}
    </span>
  );
}

function PerformanceDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const canEdit = isAdmin || !!user?.canEditPerformance;
  const [reports, setReports] = useState<HsePerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  // Filters: one week, and Health & Safety or Environmental only.
  const [week, setWeek] = useState("");
  const [part, setPart] = useState<"all" | "hs" | "env">("all");
  const showHs = part !== "env";
  const showEnv = part !== "hs";
  const names = useProfileNames();
  const creatorOf = (p: HsePerformance) => (p.createdBy ? names.get(p.createdBy) ?? "…" : "—");
  const pageRef = useRef<HTMLDivElement>(null);

  /** Print the whole summary (title → reports table) without the sidebar / top bar.
   *  The page is made as wide as the screen layout (landscape A4 proportions),
   *  so it prints exactly as seen; a printer scales it to the paper. */
  const printScreen = () => {
    const root = document.documentElement;
    const el = pageRef.current;
    const content = el ? Math.max(el.scrollWidth, ...Array.from(el.querySelectorAll("table")).map((t) => t.scrollWidth)) : 1300;
    // Chrome lays a printed page out at 3/4 of its size in px, so ask for 4/3 of the screen width.
    const w = Math.ceil((Math.max(1360, content + 48) * 4) / 3);
    const h = Math.round((w * 210) / 297);
    root.classList.add("print-screen");
    const page = document.createElement("style");
    page.textContent = `@page { size: ${w}px ${h}px; margin: 24px; }`;
    document.head.appendChild(page);
    const done = () => {
      root.classList.remove("print-screen");
      page.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 150);
  };

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchAllRows<any>("hse_performance", (q) => q.select(PERFORMANCE_LIST_COLUMNS).order("assessment_date", { ascending: false }).order("id"))
      .then((r) => active && setReports(r.map(mapPerformance)))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const scoped = useMonthScoped(
    useProjectScoped(reports, (r) => r.projectName),
    (r) => r.assessmentDate
  );
  const weeks = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of scoped) {
      const w = weekLabel(p.assessmentDate);
      if (w && (!seen.has(w) || p.assessmentDate > seen.get(w)!)) seen.set(w, p.assessmentDate);
    }
    return Array.from(seen).sort((a, b) => b[1].localeCompare(a[1])).map(([w]) => w);
  }, [scoped]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped
      .filter((p) => !week || weekLabel(p.assessmentDate) === week)
      .map((p) => ({ p, s: performanceScores(p) }))
      .filter(({ p }) => (!q ? true : [p.projectName, p.assessedBy, p.hseManager, p.contractor, p.projectDirector, weekLabel(p.assessmentDate), isAdmin && p.createdBy ? names.get(p.createdBy) ?? "" : ""].some((v) => v.toLowerCase().includes(q))));
  }, [scoped, query, names, isAdmin, week]);

  // Latest report per project for the chart, best overall first.
  const chart = useMemo(() => {
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      const cur = latest.get(r.p.projectName);
      if (!cur || r.p.assessmentDate > cur.p.assessmentDate) latest.set(r.p.projectName, r);
    }
    return Array.from(latest.values())
      .map((r) => ({ project: r.p.projectName, hs: r.s.hs.pct ?? 0, env: r.s.env.pct ?? 0, overall: r.s.overall ?? 0 }))
      .sort((a, b) => (part === "hs" ? b.hs - a.hs : part === "env" ? b.env - a.env : b.overall - a.overall));
  }, [rows, part]);

  const stats = useMemo(() => {
    const mean = (v: (number | null)[]) => {
      const x = v.filter((n): n is number => n != null);
      return x.length ? x.reduce((s, n) => s + n, 0) / x.length : null;
    };
    const hsAvg = mean(rows.map((r) => r.s.hs.pct));
    const envAvg = mean(rows.map((r) => r.s.env.pct));
    const ratings = rows.flatMap((r) => [showHs ? r.s.hsRating : null, showEnv ? r.s.envRating : null]).filter(Boolean);
    const compliant = ratings.filter((x) => x === "Compliant").length;
    const needs = ratings.filter((x) => x === "Needs Improvement").length;
    const non = ratings.filter((x) => x === "Non-Compliant").length;
    // Key focus areas: the categories with the lowest average score.
    const sums = new Map<string, { t: number; n: number }>();
    for (const { p } of rows) {
      const parts = [
        [p.hsScores, HS_ITEMS, showHs],
        [p.envScores, ENV_ITEMS, showEnv],
      ] as const;
      for (const [scores, items, on] of parts) {
        if (!on) continue;
        for (const i of itemsFor(items, scores)) {
          const v = scores[i];
          if (typeof v === "number") {
            const cur = sums.get(i) ?? { t: 0, n: 0 };
            sums.set(i, { t: cur.t + v, n: cur.n + 1 });
          }
        }
      }
    }
    const focus = Array.from(sums)
      .map(([k, v]) => ({ k, avg: v.t / v.n }))
      .filter((x) => x.avg < 7)
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 3)
      .map((x) => x.k);
    // With one part chosen, "overall" is that part's score.
    const scoreOf = (r: (typeof rows)[number]) => (part === "hs" ? r.s.hs.pct : part === "env" ? r.s.env.pct : r.s.overall);
    const overalls = rows.map(scoreOf);
    return {
      projects: new Set(rows.map((r) => r.p.projectName)).size,
      reports: rows.length,
      hsAvg,
      envAvg,
      overall: mean(overalls),
      compliant,
      needs: needs + non,
      atTarget: rows.filter((r) => scoreOf(r) != null && scoreOf(r)! >= r.p.targetPct).length,
      focus,
      asOf: rows.reduce((d, r) => (r.p.assessmentDate > d ? r.p.assessmentDate : d), ""),
    };
  }, [rows, part, showHs, showEnv]);
  const target = rows[0]?.p.targetPct ?? 70;

  const word = async (id: string) => {
    setBusy(id);
    try {
      const { data } = await supabase.from("hse_performance").select("*").eq("id", id).single();
      if (data) await exportPerformanceWord(mapPerformance(data));
    } finally {
      setBusy("");
    }
  };
  const remove = async (p: HsePerformance) => {
    if (!p.id || !window.confirm(`Delete the HSE Performance report for ${p.projectName}?`)) return;
    await supabase.from("hse_performance").delete().eq("id", p.id);
    setReports((x) => x.filter((y) => y.id !== p.id));
  };

  const exportSheets = [
    {
      name: "Weekly Performance",
      columns: [
        { header: "Week", key: "week" },
        { header: "Date", key: "date" },
        { header: "Project", key: "project" },
        { header: "Contractor", key: "contractor" },
        { header: "HSE Manager", key: "mgr" },
        { header: "Project Director", key: "director" },
        { header: "Auditor / Position", key: "by" },
        ...(isAdmin ? [{ header: "Created by", key: "createdBy" }] : []),
        { header: "H&S Score", key: "hs" },
        { header: "H&S %", key: "hsPct" },
        { header: "H&S Rating", key: "hsRating" },
        { header: "Env Score", key: "env" },
        { header: "Env %", key: "envPct" },
        { header: "Env Rating", key: "envRating" },
        { header: "Overall %", key: "overall" },
        ...HS_ITEMS.map((i) => ({ header: `H&S: ${i}`, key: `h:${i}` })),
        ...ENV_ITEMS.map((i) => ({ header: `ENV: ${i}`, key: `e:${i}` })),
      ],
      rows: rows.map(({ p, s }) => ({
        week: weekLabel(p.assessmentDate),
        date: formatDate(p.assessmentDate),
        project: p.projectName,
        contractor: p.contractor,
        mgr: p.hseManager,
        director: p.projectDirector,
        by: p.assessedBy,
        createdBy: creatorOf(p),
        hs: s.hs.max ? `${s.hs.total}/${s.hs.max}` : "N/A",
        hsPct: s.hs.pct == null ? "" : Number(s.hs.pct.toFixed(1)),
        hsRating: s.hsRating,
        env: s.env.max ? `${s.env.total}/${s.env.max}` : "N/A",
        envPct: s.env.pct == null ? "" : Number(s.env.pct.toFixed(1)),
        envRating: s.envRating,
        overall: s.overall == null ? "" : Number(s.overall.toFixed(1)),
        ...Object.fromEntries(HS_ITEMS.map((i) => [`h:${i}`, typeof p.hsScores[i] === "number" ? p.hsScores[i] : "N/A"])),
        ...Object.fromEntries(ENV_ITEMS.map((i) => [`e:${i}`, typeof p.envScores[i] === "number" ? p.envScores[i] : "N/A"])),
      })),
    },
  ];

  return (
    <div ref={pageRef}>
      <PageTitle
        section={
          <span className="flex items-center gap-3">
            <BrandMark size={40} />
            HSE Performance
          </span>
        }
        title="Weekly Performance Summary"
      >
        {stats.asOf && (
          <span className="inline-flex items-center gap-2 rounded-xl border border-[#f36f24]/50 px-3.5 py-2 text-sm font-semibold text-white/90">
            <CalendarDays className="h-4 w-4 text-[#ff8a3d]" />
            As of {formatDate(stats.asOf)}
          </span>
        )}
        <label className="print-hide flex items-center gap-2 text-sm font-medium text-white/80">
          <CalendarDays className="h-4 w-4 text-brand-orange" />
          WEEK
          <select value={week} onChange={(e) => setWeek(e.target.value)} className={`input-field !w-auto min-w-[9rem] !rounded-xl !border-white/25 !bg-black !py-2 !text-white [color-scheme:dark] ${week ? "!border-brand-orange font-semibold" : ""}`} style={{ backgroundColor: "#000", color: "#fff" }}>
            <option value="">All Weeks</option>
            {weeks.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
        <label className="print-hide flex items-center gap-2 text-sm font-medium text-white/80">
          <Layers className="h-4 w-4 text-brand-orange" />
          SHOW
          <select value={part} onChange={(e) => setPart(e.target.value as typeof part)} className={`input-field !w-auto min-w-[12rem] !rounded-xl !border-white/25 !bg-black !py-2 !text-white [color-scheme:dark] ${part !== "all" ? "!border-brand-orange font-semibold" : ""}`} style={{ backgroundColor: "#000", color: "#fff" }}>
            <option value="all">Health &amp; Safety · Environmental</option>
            <option value="hs">Health &amp; Safety</option>
            <option value="env">Environmental</option>
          </select>
        </label>
        <span className="print-hide">
          <ExportExcelButton filename="Weekly Performance Reports" sheets={exportSheets} disabled={rows.length === 0} />
        </span>
        <button type="button" onClick={printScreen} className="print-hide btn-secondary gap-2">
          <Printer className="h-4 w-4" /> Print Screen
        </button>
        <Link href="/hse-performance/new" className="print-hide btn-primary gap-2">
          <Plus className="h-4 w-4" /> New Weekly Report
        </Link>
      </PageTitle>

      <SummaryCards
        dark
        cards={[
          { label: "Projects Assessed", value: stats.projects, icon: ClipboardList, color: "#F36F24" },
          ...(showHs ? [{ label: "Avg. Health & Safety", value: pct(stats.hsAvg), icon: ShieldCheck, color: "#F36F24" }] : []),
          ...(showEnv ? [{ label: "Avg. Environmental", value: pct(stats.envAvg), icon: Leaf, color: "#16A34A" }] : []),
          { label: "Weekly Reports", value: stats.reports, icon: FileText, color: "#F36F24" },
          { label: "Compliant Ratings", value: stats.compliant, icon: BadgeCheck, color: "#16A34A" },
          { label: "Needs Improvement", value: stats.needs, icon: TriangleAlert, color: "#D97706" },
        ]}
      />

      <div className="print-avoid-break print-two-col mb-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* ---- Performance score by project ---- */}
        <DarkPanel>
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <h2 className={`${CHART_TITLE} flex items-center gap-2`}>
              <ChartColumnIncreasing className="h-5 w-5 text-[#ff8a3d]" /> Performance Score by Project · {week || "latest week"}
            </h2>
            <div className="ms-auto flex flex-wrap gap-4 text-xs text-white/80">
              {showHs && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm" style={{ background: HS_COLOR }} /> Health &amp; Safety (HSE)
                </span>
              )}
              {showEnv && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm" style={{ background: ENV_COLOR }} /> Environmental (ENV)
                </span>
              )}
            </div>
          </div>
          {loading ? (
            <p className="py-16 text-center text-sm text-white/50">Loading…</p>
          ) : !chart.length ? (
            <p className="py-16 text-center text-sm text-white/50">No reports yet — click New Weekly Report to add the first one.</p>
          ) : (
            <div className="print-expand overflow-y-auto pe-1" style={{ maxHeight: 10 * 44 + 40 }}>
              <div style={{ height: chart.length * 44 + 40 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 0 }} barGap={2} barCategoryGap={8}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: "#a1a1aa" }} axisLine={{ stroke: "rgba(255,255,255,0.15)" }} tickLine={false} />
                    <YAxis type="category" dataKey="project" width={120} interval={0} tick={{ fontSize: 12.5, fill: "#f4f4f5", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name === "hs" ? "Health & Safety" : "Environmental"]} contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, fontSize: 12, color: "#fff" }} labelStyle={{ color: "#fff", fontWeight: 600 }} cursor={{ fill: "rgba(255,255,255,0.06)" }} />
                    <ReferenceLine x={target} stroke="#84cc16" strokeDasharray="6 4" strokeOpacity={0.7} />
                    {showHs && <Bar dataKey="hs" fill={HS_COLOR} radius={[0, 3, 3, 0]} barSize={12} isAnimationActive={false} style={{ filter: "drop-shadow(0 0 6px rgba(243,111,36,0.45))" }}>
                      <LabelList dataKey="hs" position="right" fontSize={10.5} fill="#e4e4e7" formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} />
                    </Bar>}
                    {showEnv && <Bar dataKey="env" fill={ENV_COLOR} radius={[0, 3, 3, 0]} barSize={12} isAnimationActive={false} style={{ filter: "drop-shadow(0 0 6px rgba(74,222,128,0.4))" }}>
                      <LabelList dataKey="env" position="right" fontSize={10.5} fontWeight={700} fill="#f4f4f5" formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} />
                    </Bar>}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </DarkPanel>

        <div className="flex min-w-0 flex-col gap-5">
          {/* ---- Overall score ---- */}
          <DarkPanel>
            <h2 className={`${CHART_TITLE} mb-4 flex items-center gap-2`}>
              <Target className="h-5 w-5 text-[#ff8a3d]" /> Overall Performance Score
            </h2>
            <div className="flex flex-wrap items-center justify-around gap-5">
              <ScoreRing value={stats.overall} />
              <div className="hidden h-28 w-px bg-white/15 sm:block" />
              <div className="flex min-w-[190px] flex-col gap-3">
                {showHs && <MiniScore icon={ShieldCheck} value={stats.hsAvg} label="Health & Safety" color={HS_COLOR} />}
                {showEnv && <MiniScore icon={Leaf} value={stats.envAvg} label="Environmental" color={ENV_COLOR} />}
              </div>
            </div>
          </DarkPanel>

          {/* ---- Summary ---- */}
          <DarkPanel className="flex-1">
            <h2 className={`${CHART_TITLE} mb-3 flex items-center gap-2`}>
              <Gauge className="h-5 w-5 text-[#ff8a3d]" /> Summary
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed text-white/85">
              <Bullet>
                <b>{stats.projects}</b> projects assessed in <b>{stats.reports}</b> reports, overall score <b>{pct(stats.overall)}</b>.
              </Bullet>
              <Bullet>
                {showHs && (
                  <>
                    Average H&amp;S score: <b>{pct(stats.hsAvg)}</b>
                  </>
                )}
                {showHs && showEnv && <> &nbsp;|&nbsp; </>}
                {showEnv && (
                  <>
                    Average Environmental score: <b>{pct(stats.envAvg)}</b>
                  </>
                )}
                .
              </Bullet>
              <Bullet>
                <b>{stats.atTarget}</b> of {stats.reports} reports at or above the {target}% target ({stats.compliant} compliant, {stats.needs} need improvement).
              </Bullet>
              {stats.focus.length > 0 && <Bullet>Key focus areas: {stats.focus.join(", ")}.</Bullet>}
            </ul>
          </DarkPanel>
        </div>
      </div>

      {/* ---- Reports ---- */}
      <DarkPanel className="mb-5">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className={`${TABLE_TITLE} flex items-center gap-2`}>
            <Layers className="h-5 w-5 text-[#ff8a3d]" /> {REPORT_TITLE}s
          </h2>
          <label className="print-hide relative w-full sm:ms-auto sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search project, contractor, auditor, creator…" className={SEARCH_INPUT} />
          </label>
        </div>
        <div className="print-expand overflow-x-auto rounded-lg">
          <table className="w-full min-w-[1360px] text-start text-sm">
            <thead>
              <tr className={TH_ROW}>
                <th className={`${TH} rounded-s-lg`}>Project</th>
                <th className={TH}>Week</th>
                <th className={TH}>Contractor</th>
                <th className={TH}>Auditor</th>
                {isAdmin && <th className={TH}>Created by</th>}
                {showHs && <th className={`${TH} !text-center`}>H&amp;S Score</th>}
                {showEnv && <th className={`${TH} !text-center`}>ENV Score</th>}
                {part === "all" && <th className={`${TH} !text-center`}>Overall</th>}
                {showHs && <th className={`${TH} !text-center`}>H&amp;S Rating</th>}
                {showEnv && <th className={`${TH} !text-center`}>ENV Rating</th>}
                <th className={`${TH} print-hide rounded-e-lg !text-center`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-white/50">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-white/50">
                    No reports yet — click New Weekly Report to add the first one.
                  </td>
                </tr>
              ) : (
                rows.map(({ p, s }) => (
                  <tr key={p.id} onClick={() => router.push(`/hse-performance/${p.id}`)} className={`${TR} cursor-pointer`}>
                    <td className={`${TD} font-bold text-white`}>{p.projectName}</td>
                    <td className={`${TD} whitespace-nowrap text-white/80`}>
                      <span className="font-semibold text-white">{weekLabel(p.assessmentDate)}</span>
                      <span className="block text-xs text-white/50">{formatDate(p.assessmentDate)}</span>
                    </td>
                    <td className={`${TD} text-white/80`}>{p.contractor || "—"}</td>
                    <td className={`${TD} text-white/80`}>{p.assessedBy || "—"}</td>
                    {isAdmin && (
                      <td className={`${TD} text-white/80`}>
                        {creatorOf(p)}
                        {p.createdAt && <span className="block text-xs text-white/45">{formatDate(p.createdAt.slice(0, 10))}</span>}
                      </td>
                    )}
                    {showHs && (
                      <td className={`${TD} text-center`}>
                        <OverallChip value={s.hs.pct} />
                      </td>
                    )}
                    {showEnv && (
                      <td className={`${TD} text-center`}>
                        <OverallChip value={s.env.pct} />
                      </td>
                    )}
                    {part === "all" && (
                      <td className={`${TD} text-center`}>
                        <OverallChip value={s.overall} />
                      </td>
                    )}
                    {showHs && (
                      <td className={`${TD} text-center`}>
                        <RatingPill r={s.hsRating} />
                      </td>
                    )}
                    {showEnv && (
                      <td className={`${TD} text-center`}>
                        <RatingPill r={s.envRating} />
                      </td>
                    )}
                    <td className={`${TD} print-hide text-center`} onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <Link
                          href={`/hse-performance/${p.id}`}
                          title={canEdit ? "Edit" : "View"}
                          className="flex h-9 items-center gap-1 rounded-md border border-white/20 bg-white/[0.06] px-2 text-xs font-bold text-white hover:border-[#f36f24]"
                        >
                          {canEdit ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {canEdit ? "Edit" : "View"}
                        </Link>
                        <button
                          type="button"
                          onClick={() => p.id && word(p.id)}
                          title="Download Word"
                          className="flex h-9 items-center gap-1 rounded-md border border-[#2b579a]/70 bg-[#2b579a]/25 px-2 text-xs font-bold text-white hover:bg-[#2b579a]/50"
                        >
                          {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Word
                        </button>
                        <a
                          href={`/hse-performance/${p.id}/print`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Print / save as PDF"
                          className="flex h-9 items-center gap-1 rounded-md border border-red-500/60 bg-red-500/15 px-2 text-xs font-bold text-white hover:bg-red-500/30"
                        >
                          <FileText className="h-4 w-4" /> PDF
                        </a>
                        {isAdmin && (
                          <button type="button" onClick={() => remove(p)} title="Delete" className="flex h-9 w-9 items-center justify-center rounded-md text-white/50 hover:bg-red-500/20 hover:text-red-400">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </DarkPanel>
    </div>
  );
}
