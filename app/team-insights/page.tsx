"use client";

/**
 * Team Insights — a private HR view of the HSE team (payroll, contracts,
 * performance, Saudization, changes). Only the people listed for
 * "team-insights" in the database can open it, each with their own page
 * password (the data is returned only with it), and it locks itself after
 * 10 minutes without activity.
 */

import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  CalendarClock, Crown, Flower2, Heart, IdCard, Lightbulb, LockKeyhole, Printer, Search, Sparkles, TrendingDown, Users, Wallet, type LucideIcon,
} from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { supabase } from "@/lib/supabaseClient";
import { usePrivatePage } from "@/lib/usePrivatePage";
import { useAuth } from "@/context/AuthContext";
import { montserrat } from "@/lib/fonts";

export default function TeamInsightsPage() {
  return (
    <ProtectedRoute hideProjectFilter>
      <Gate />
    </ProtectedRoute>
  );
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type Table = { cols: string[]; rows: unknown[][] };
type Unlocked = { dash: Dash; updated: string | null; pw: string };
type Dash = {
  roster: Table;
  saudization: { directSaudi: number; directNonSaudi: number; directTotal: number; target: number; allSaudi: number; allNonSaudi: number; allTotal: number };
  financialImpact: [string, number][];
  costs: [string, number][];
  payrollSplit: unknown[][];
  projectPayroll: [string, number][];
  journey: [string | null, string, number][];
  hired: [string, number][];
  upcomingHires: [string, number][];
  pendingTerminations: [string, number][];
  terminations: Table;
  terminationList: Table;
  securityTransfer: Table;
  increments: Table;
  hsemIncrements: Table;
  renewals: Table;
  ceoReduction: Table;
  source: { file: string; asOf: string };
};
type Row = Record<string, unknown>;
const rowsOf = (t?: Table): Row[] => (t ? t.rows.map((r) => Object.fromEntries(t.cols.map((c, i) => [c, r[i]]))) : []);

type Person = {
  id: number; name: string; project: string; title: string; occupancy: string; hired: string | null; contractEnd: string | null;
  iqamaEnd: string | null; sponsor: string; nationality: string; salary: number; grade: string; status: string | null; promo: boolean;
};

// ---------------------------------------------------------------------------
// Look
// ---------------------------------------------------------------------------

const ROSE = "#f36f24";
const ROSE_SOFT = "#ffb27a";
const PLUM = "#f4f4f5";
const LILAC = "#60a5fa";
const PEACH = "#fbbf24";
const MINT = "#34d399";
const GOLD = "#d9a441";
const INK = "#f4f4f5";
const PALETTE = [ROSE, LILAC, PEACH, MINT, "#60a5fa", "#94a3b8", GOLD, "#93c5fd", "#2dd4bf", "#86efac", "#fcd34d", "#fb7185"];

const CARD = "print-avoid-break rounded-[26px] border border-[#2e2e35] bg-[#17171b] shadow-[0_18px_40px_-22px_rgba(0,0,0,0.7)] backdrop-blur";
const H2 = "flex items-center gap-2 text-[15px] font-extrabold tracking-wide text-[#f4f4f5]";

const SAR = (n: number) => `${Math.round(n).toLocaleString("en-US")} SAR`;
const K = (n: number) => (Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : Math.abs(n) >= 10_000 ? `${Math.round(n / 1000)}K` : Math.round(n).toLocaleString("en-US"));
const DAY = 86_400_000;
const daysTo = (iso: string | null) => (iso ? Math.round((Date.parse(iso) - Date.now()) / DAY) : null);
const fmtDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso)) : "—";

const GRADE_ORDER = ["Outstanding", "A+", "A", "B+ / A", "B / A", "B+", "B", "C+", "C", "D"];
const gradeScore = (g: string) => ({ Outstanding: 10, "A+": 9, A: 8, "B+ / A": 7.5, "B / A": 7, "B+": 6.5, B: 5.5, "C+": 4.5, C: 3.5, D: 2 } as Record<string, number>)[g] ?? null;
const gradeColor = (g: string) => (/^(Outstanding|A)/.test(g) ? MINT : /^B/.test(g) ? LILAC : /^C/.test(g) ? PEACH : g === "D" ? ROSE : "#d4d4d8");
const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
/** The team a person works in (Occupancy column). */
const OCCUPANCIES = [
  { key: "safety", label: "Safety", color: ROSE },
  { key: "security", label: "Security", color: LILAC },
  { key: "nurse", label: "Nurse / Environmental", color: MINT },
  { key: "other", label: "Lifting / other", color: PEACH },
] as const;
const occupancyOf = (o: string, title = "") =>
  /secur|hsse/i.test(o + " " + title) ? "security" : /nurse|environ/i.test(o + " " + title) ? "nurse" : /lifting/i.test(title) ? "other" : /safety/i.test(o) ? "safety" : "other";
/** A project's main name ("KSP/Sharma" → "KSP"). */
const projKey = (p: string) => cleanProject(p).split("/")[0].trim();
/** Same project, whatever the spelling ("Al Arab Hosp" = "AL ARAB HOSPITAL", "Seven" = "SEVEN"). */
const sameProject = (a: string, b: string) => {
  const x = projKey(a).toLowerCase().replace(/[^a-z0-9]/g, "");
  const y = projKey(b).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!x || !y) return false;
  const n = Math.min(6, x.length, y.length);
  return x === y || x.slice(0, n) === y.slice(0, n);
};
const cleanProject = (p: string) => (p || "—").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------
// Gate: nothing is fetched or shown unless the database says this person may,
// and the data opens only with the page password she sets on her first visit.
// ---------------------------------------------------------------------------

const PAGE = "team-insights";
const IDLE_MS = 10 * 60 * 1000;

type LockInfo = { has_password: boolean };

function Gate() {
  const allowed = usePrivatePage(PAGE);
  const [info, setInfo] = useState<LockInfo | null>(null);
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [lockedByIdle, setLockedByIdle] = useState(false);

  const loadInfo = () =>
    supabase.rpc("page_lock_info", { p: PAGE }).then(({ data }) => setInfo((data as LockInfo) ?? { has_password: false }));
  useEffect(() => {
    if (allowed) loadInfo();
  }, [allowed]);

  // Lock again after 10 minutes without any activity on the page.
  useEffect(() => {
    if (!unlocked) return;
    let timer = window.setTimeout(lock, IDLE_MS);
    function lock() {
      setUnlocked(null);
      setLockedByIdle(true);
    }
    const poke = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lock, IDLE_MS);
    };
    const events = ["mousemove", "mousedown", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, poke));
    };
  }, [unlocked]);

  if (allowed === null || (allowed && !info)) {
    return <div className="grid min-h-[60vh] place-items-center text-sm text-white/60">Loading…</div>;
  }
  if (!allowed) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-center">
        <div>
          <LockKeyhole className="mx-auto h-10 w-10 text-white/40" />
          <p className="mt-3 text-lg font-bold text-white/80">This page isn’t available.</p>
        </div>
      </div>
    );
  }
  if (!unlocked) {
    return (
      <LockScreen
        info={info!}
        idle={lockedByIdle}
        onOpen={(v) => {
          setLockedByIdle(false);
          setUnlocked(v);
          loadInfo();
        }}
      />
    );
  }
  return <Insights dash={unlocked.dash} updated={unlocked.updated} pw={unlocked.pw} onLock={() => setUnlocked(null)} />;
}

/** The page data: the database returns it only with the right password. */
async function readData(pw: string): Promise<Unlocked> {
  const { data, error } = await supabase.rpc("read_page_data", { p: PAGE, pw });
  if (error) throw new Error("load");
  const r = data as { data?: Dash; updated_at?: string; error?: string; left?: number; until?: string; edits?: Record<string, Record<string, unknown>> };
  if (r?.error === "wrong") throw new Error(r.left ? `That password isn’t right (${r.left} tries left).` : "That password isn’t right. The page is now locked for 15 minutes.");
  if (r?.error === "locked") throw new Error("Too many wrong tries — the page is locked for a few minutes.");
  if (r?.error === "empty") throw new Error("The data isn’t loaded yet.");
  if (!r?.data) throw new Error("Something went wrong — please try again.");
  // Changes made on the page are applied on top of the file's roster.
  const dash = r.data;
  const edits = r.edits ?? {};
  const cols = dash.roster.cols;
  dash.roster = {
    ...dash.roster,
    rows: dash.roster.rows.map((row) => {
      const e = edits[String(row[0])];
      return e ? row.map((v, i) => (cols[i] in e ? e[cols[i]] : v)) : row;
    }),
  };
  // "Eligible for promotion" is a tick box on the page (kept with the edits), added as one more column.
  dash.roster = {
    ...dash.roster,
    cols: [...dash.roster.cols, "promo"],
    rows: dash.roster.rows.map((row) => [...row, edits[String(row[0])]?.promo ? 1 : 0]),
  };
  return { dash, updated: r.updated_at ?? null, pw };
}

function LockScreen({ info, idle, onOpen }: { info: LockInfo; idle: boolean; onOpen: (v: Unlocked) => void }) {
  const { user } = useAuth();
  const first = (user?.name ?? "").split(/\s+/)[0];
  const creating = !info.has_password;
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (creating) {
      if (pw.length < 8) return setErr("Use at least 8 characters.");
      if (pw !== pw2) return setErr("The two passwords don’t match.");
    }
    setBusy(true);
    try {
      if (creating) {
        const { data: ok } = await supabase.rpc("set_page_password", { p: PAGE, pw });
        if (!ok) throw new Error("The password couldn’t be saved — please try again.");
      }
      onOpen(await readData(pw));
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  const input =
    "w-full rounded-2xl border border-[#34343c] bg-[#1d1d22] px-4 py-3 text-[15px] text-[#f4f4f5] outline-none placeholder:text-[#71717a] focus:ring-4 focus:ring-[#ffb27a]/50";
  return (
    <div
      className={`${montserrat.className} relative -m-4 grid min-h-[85vh] place-items-center overflow-hidden p-4 sm:-m-6`}
      style={{
        background:
          "radial-gradient(700px 400px at 10% 10%, #2a1a10 0%, transparent 60%), radial-gradient(700px 400px at 90% 20%, #14161d 0%, transparent 60%), #0c0c0e",
      }}
    >
      <form onSubmit={submit} className={`relative z-10 w-full max-w-md p-8 text-center ${CARD}`}>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#f36f24] to-[#ff8a3d] text-white shadow-lg">
          <LockKeyhole className="h-7 w-7" />
        </span>
        <p className={`mt-4 text-[26px] font-black leading-none text-[#f36f24]`}>{creating ? `Welcome${first ? ", " + first : ""}` : `Hello again${first ? ", " + first : ""}`}</p>
        <p className="mt-3 text-[14px] text-[#f4f4f5]">
          {creating
            ? "Create your own password for this page. It’s needed every time you open it."
            : idle
              ? "The page locked itself after 10 minutes without activity. Enter your password to continue."
              : "Enter your page password."}
        </p>
        <div className="mt-6 space-y-3 text-left">
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder={creating ? "New password" : "Password"} autoFocus autoComplete={creating ? "new-password" : "current-password"} className={input} />
          {creating && (
            <input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repeat the password" autoComplete="new-password" className={input} />
          )}
          <label className="flex items-center gap-2 text-[12px] font-semibold text-[#a1a1aa]">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-[#f36f24]" /> Show password
          </label>
        </div>
        {err && <p className="mt-3 text-[13px] font-bold text-[#ef4444]">{err}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-2xl bg-gradient-to-r from-[#f36f24] to-[#ff8a3d] py-3 text-[15px] font-extrabold text-white shadow-lg disabled:opacity-60"
        >
          {busy ? "Opening…" : creating ? "Create password & open" : "Open"}
        </button>
        {creating && (
          <p className="mt-4 text-[11px] leading-relaxed text-[#a1a1aa]">
            Keep it somewhere safe. If it’s ever forgotten, it can be reset by the system owner.
          </p>
        )}
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

const REMOVED = "Left|"; // status of someone who has left: "Left|<status they had before>"

function Insights({ dash: dash0, updated, pw, onLock }: { dash: Dash; updated: string | null; pw: string; onLock: () => void }) {
  const [dash, setDash] = useState(dash0);
  /** Saves many people's changes (the spreadsheet), then updates the whole page once. Returns the ids that failed. */
  async function saveMany(changes: Record<number, Record<string, unknown>>): Promise<number[]> {
    const ids = Object.keys(changes).map(Number);
    const ok: number[] = [];
    const failed: number[] = [];
    for (let i = 0; i < ids.length; i += 6) {
      await Promise.all(
        ids.slice(i, i + 6).map(async (id) => {
          const { data, error } = await supabase.rpc("edit_page_person", { p: PAGE, pw, pid: String(id), f: changes[id] });
          if (error || (data as { ok?: boolean } | null)?.ok !== true) failed.push(id);
          else ok.push(id);
        }),
      );
    }
    if (ok.length) {
      setDash((prev) => {
        const cols = prev.roster.cols;
        return { ...prev, roster: { ...prev.roster, rows: prev.roster.rows.map((row) => (ok.includes(Number(row[0])) ? row.map((v, i) => (cols[i] in changes[Number(row[0])] ? changes[Number(row[0])][cols[i]] : v)) : row)) } };
      });
    }
    return failed;
  }

  const { user } = useAuth();
  const first = (user?.name ?? "").split(/\s+/)[0] || "there";

  const allPeople: Person[] = useMemo(
    () =>
      rowsOf(dash.roster).map((r) => ({
        id: Number(r.id),
        name: String(r.name ?? "").replace(/\s+/g, " ").trim(),
        project: cleanProject(String(r.project ?? "")),
        title: String(r.title ?? "—"),
        occupancy: String(r.occupancy ?? ""),
        hired: (r.hired as string) ?? null,
        contractEnd: (r.contractEnd as string) ?? null,
        iqamaEnd: (r.iqamaEnd as string) ?? null,
        sponsor: String(r.sponsor ?? "—"),
        nationality: String(r.nationality ?? "—"),
        salary: Number(r.salary ?? 0),
        grade: String(r.grade ?? "Not rated"),
        status: (r.status as string) ?? null,
        promo: Boolean(r.promo),
      })),
    [dash],
  );
  // People who have left ("Left|<old status>") are out of the headcount, payroll and charts, but count as terminations / cost reduction.
  const isRemoved = (p: Person) => !!p.status && p.status.startsWith(REMOVED);
  const people = useMemo(() => allPeople.filter((p) => !isRemoved(p)), [allPeople]);
  const removedPeople = useMemo(() => allPeople.filter(isRemoved), [allPeople]);
  // ---- Project filter (top of the page) --------------------------------
  const [proj, setProj] = useState("");
  const projectList = useMemo(
    () => [...new Set([...people.map((p) => projKey(p.project)), ...rowsOf(dash.securityTransfer).map((r) => projKey(String(r.project ?? "")))])].filter((p) => p && p !== "—").sort(),
    [people, dash],
  );
  const inProj = (name: unknown) => !proj || sameProject(String(name ?? ""), proj);
  const shown = people.filter((p) => inProj(p.project));
  const active = shown.filter((p) => !p.status);
  const leaving = shown.filter((p) => p.status);

  // ---- Headline numbers --------------------------------------------------
  const payroll = active.reduce((s, p) => s + p.salary, 0);
  const avg = active.length ? payroll / active.length : 0;
  const sz = proj
    ? (() => {
        const saudi = active.filter((p) => /saudi/i.test(p.nationality)).length;
        return { ...dash.saudization, directSaudi: saudi, directTotal: active.length || 1 };
      })()
    : dash.saudization;
  const saudiGap = Math.max(0, sz.target - sz.directSaudi);
  const contracts90 = active.filter((p) => {
    const d = daysTo(p.contractEnd);
    return d !== null && d <= 90;
  });
  const contracts61to90 = active.filter((p) => {
    const d = daysTo(p.contractEnd);
    return d !== null && d >= 61 && d <= 90;
  });
  // Total reductions: every termination phase (Phase 1–9) plus the salaries moved to Security.
  // Someone on the file's termination list is already in its terminations; anyone else who leaves is a new termination.
  const leftAll = removedPeople;
  const listedIds = new Set(rowsOf(dash.terminationList).map((r) => Number(r.id)));
  const leftNew = leftAll.filter((p) => !listedIds.has(p.id));
  const leftAllPay = leftAll.reduce((t, p) => t + p.salary, 0);
  const leftNewPay = leftNew.reduce((t, p) => t + p.salary, 0);
  const reductions = rowsOf(dash.terminations).reduce((t, x) => t + Number(x.salary ?? 0), 0) + leftNewPay;
  // Financial impact from the file (fired − hired, per month).
  const fiNet = (dash.financialImpact.find(([k]) => /financial impact/i.test(k))?.[1] ?? 0) + leftNewPay;
  const endWithin = (iso: string | null) => {
    const d = daysTo(iso);
    return d !== null && (endWin === 0 || d <= endWin * 30);
  };
  const iqamaDue = active.filter((p) => {
    const d = daysTo(p.iqamaEnd);
    return d !== null && d <= 30;
  });
  const journey = dash.journey;
  const start = journey[0]?.[2] ?? 0;
  const now = (journey[journey.length - 1]?.[2] ?? 0) - leftAllPay;
  const saved = start - now;

  // ---- Groupings ---------------------------------------------------------
  const byProject = useMemo(() => {
    const m = new Map<string, { n: number; pay: number; parts: Record<string, { n: number; pay: number }> }>();
    for (const p of active) {
      const k = p.project.split("/")[0].trim();
      const v = m.get(k) ?? { n: 0, pay: 0, parts: {} };
      v.n++;
      v.pay += p.salary;
      const g = occupancyOf(p.occupancy, p.title);
      const part = (v.parts[g] ??= { n: 0, pay: 0 });
      part.n++;
      part.pay += p.salary;
      m.set(k, v);
    }
    // The security team moved to its own OU still counts in each project's HSSE cost.
    for (const r of rowsOf(dash.securityTransfer).filter((r) => inProj(r.project))) {
      const k = cleanProject(String(r.project ?? ""));
      const pay = Number(r.salary ?? 0);
      const v = m.get(k) ?? { n: 0, pay: 0, parts: {} };
      v.n++;
      v.pay += pay;
      const part = (v.parts.security ??= { n: 0, pay: 0 });
      part.n++;
      part.pay += pay;
      m.set(k, v);
    }
    return [...m.entries()].map(([name, v]) => ({ name, ...v, avg: v.pay / v.n })).sort((a, b) => b.pay - a.pay);
  }, [active, dash, proj]);

  const byNationality = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of shown) m.set(p.nationality, (m.get(p.nationality) ?? 0) + 1);
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [shown]);

  const byGrade = useMemo(() => {
    const m = new Map<string, { n: number; pay: number }>();
    for (const p of active) {
      const v = m.get(p.grade) ?? { n: 0, pay: 0 };
      v.n++;
      v.pay += p.salary;
      m.set(p.grade, v);
    }
    return [...m.entries()]
      .map(([grade, v]) => ({ grade, n: v.n, avg: Math.round(v.pay / v.n) }))
      .sort((a, b) => (GRADE_ORDER.indexOf(a.grade) + 99) % 99 - (GRADE_ORDER.indexOf(b.grade) + 99) % 99);
  }, [active]);

  // Contracts ending in the next 12 months, by month and by grade group.
  const contractMonths = useMemo(() => {
    const out: { m: string; top: number; mid: number; low: number }[] = [];
    const base = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
      out.push({ m: d.toLocaleString("en-US", { month: "short", year: "2-digit" }), top: 0, mid: 0, low: 0 });
    }
    for (const p of active) {
      if (!p.contractEnd) continue;
      const e = new Date(p.contractEnd);
      const i = (e.getFullYear() - base.getFullYear()) * 12 + e.getMonth() - base.getMonth();
      if (i < 0 || i > 11) continue;
      const g = /^(Outstanding|A)/.test(p.grade) ? "top" : /^B/.test(p.grade) ? "mid" : "low";
      out[i][g]++;
    }
    return out;
  }, [active]);

  // Pay vs performance: each person's salary against the median of their job title.
  const titleMedian = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const p of active) if (p.salary) m.set(p.title, [...(m.get(p.title) ?? []), p.salary]);
    return new Map([...m.entries()].map(([k, v]) => [k, median(v)]));
  }, [active]);
  const stars = active
    .filter((p) => /^(Outstanding|A)/.test(p.grade) && p.salary && p.salary < (titleMedian.get(p.title) ?? 0) * 0.85)
    .sort((a, b) => a.salary / (titleMedian.get(a.title) ?? 1) - b.salary / (titleMedian.get(b.title) ?? 1));
  const watch = active.filter((p) => /^(C|D)/.test(p.grade) && (daysTo(p.contractEnd) ?? 999) <= 120);
  const scatter = active
    .filter((p) => gradeScore(p.grade) !== null && p.salary)
    .map((p) => ({ x: gradeScore(p.grade)! + (((p.id * 37) % 10) - 5) / 25, y: p.salary, name: p.name, grade: p.grade, title: p.title }));

  // Pay per grade: every person as a dot on a salary line, with the middle (median) marked.
  const payRows = (() => {
    const m = new Map<string, { score: number; v: { y: number; name: string; title: string }[] }>();
    for (const d of scatter) {
      if (d.y >= 40000) continue;
      const g = m.get(d.grade) ?? { score: gradeScore(d.grade) ?? 0, v: [] };
      g.v.push({ y: d.y, name: d.name, title: d.title });
      m.set(d.grade, g);
    }
    return [...m.entries()]
      .map(([grade, g]) => ({ grade, score: g.score, n: g.v.length, v: g.v, med: median(g.v.map((x) => x.y)), min: Math.min(...g.v.map((x) => x.y)), max: Math.max(...g.v.map((x) => x.y)) }))
      .sort((a, b) => b.score - a.score);
  })();
  const payMax = Math.max(7000, Math.ceil(Math.max(...payRows.map((r) => r.max), 0) / 7000) * 7000);

  // Terminations by phase.
  const phases = useMemo(() => {
    const m = new Map<string, { n: number; pay: number }>();
    for (const r of rowsOf(dash.terminations)) {
      const k = String(r.phase ?? "");
      const v = m.get(k) ?? { n: 0, pay: 0 };
      v.n++;
      v.pay += Number(r.salary ?? 0);
      m.set(k, v);
    }
    if (leftNew.length) m.set("Left since Phase 9", { n: leftNew.length, pay: leftNewPay });
    return [...m.entries()].map(([phase, v]) => ({ phase: phase.replace("Security OU Transfer", "Security transfer"), ...v }));
  }, [dash, leftNew.length, leftNewPay]);

  // Financial impact per phase (SAR / month): terminated (red), hired (green), termination list = Phase 9 (brown).
  const impact = useMemo(() => {
    const hired = new Map<string, number>();
    let cur = "";
    for (const [ph, label, v] of dash.journey) {
      if (ph) cur = ph;
      if (/recruit/i.test(label)) hired.set(cur, (hired.get(cur) ?? 0) + v);
    }
    return phases.map((p) => {
      const list = p.phase === "Phase 9";
      const sec = /Security/.test(p.phase);
      return {
        phase: p.phase,
        n: p.n,
        terminated: !list && !sec ? p.pay : undefined,
        list: list ? p.pay : undefined,
        security: sec ? p.pay : undefined,
        hired: hired.get(p.phase),
      };
    });
  }, [phases, dash]);
  const increments = rowsOf(dash.increments).filter((r) => inProj(r.project));
  const incCost = increments.reduce((s, r) => s + (Number(r.recommended) - Number(r.salary)), 0);
  const incPct = increments.length ? increments.reduce((s, r) => s + (Number(r.recommended) / Number(r.salary) - 1), 0) / increments.length : 0;
  const leavingSaving = leaving.reduce((s, p) => s + p.salary, 0);
  const upcomingHires = dash.upcomingHires.reduce((s, r) => s + r[1], 0);

  // ---- Headcount + KPI overview (everyone on the list, leaving included) ----
  const tally = (key: (p: Person) => string, first: string[] = []) => {
    const m = new Map<string, number>(first.map((k) => [k, 0]));
    for (const p of shown) m.set(key(p), (m.get(key(p)) ?? 0) + 1);
    const head = first.map((k) => [k, m.get(k) ?? 0] as [string, number]);
    const rest = [...m.entries()].filter(([k]) => !first.includes(k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [...head, ...rest];
  };
  const POSITIONS = ["Director", "HSE Regional Manager", "HSE Project Manager", "HSE Site Manager", "HSE Deputy Manager", "HSE Assistant Manager", "HSE Team Leader", "HSE Supervisor", "Nurse Supervisor"];
  const posOf = (t: string) =>
    /director/i.test(t) ? "Director"
    : /^regional hse manager/i.test(t) ? "HSE Regional Manager"
    : /^project manager/i.test(t) ? "HSE Project Manager"
    : /^manager site/i.test(t) ? "HSE Site Manager"
    : /^deputy manager/i.test(t) ? "HSE Deputy Manager"
    : /^assistant manager/i.test(t) ? "HSE Assistant Manager"
    : /^team leader/i.test(t) ? "HSE Team Leader"
    : /^(supervisor\s*[–-]\s*nurse|nurse\s*[–-]\s*supervisor)/i.test(t) ? "Nurse Supervisor"
    : /^supervisor/i.test(t) ? "HSE Supervisor"
    : t;
  const sponsorOf = (t: string) => (/^mahara/i.test(t) ? "Mahara" : /^jay/i.test(t) ? "Jay" : /first fix\s*[–-]\s*saudi$/i.test(t) ? "First Fix Saudi" : t);
  const headPos = tally((p) => posOf(p.title), POSITIONS).filter(([, n]) => n > 0);
  const headSpon = tally((p) => sponsorOf(p.sponsor), ["First Fix", "First Fix Saudi", "Mahara", "Jay"]);
  const incIds = new Set([...rowsOf(dash.increments), ...rowsOf(dash.hsemIncrements)].map((r) => Number(r.id)));
  const career = {
    promo: shown.filter((p) => p.promo && !incIds.has(p.id)).length,
    inc: shown.filter((p) => !p.promo && incIds.has(p.id)).length,
    both: shown.filter((p) => p.promo && incIds.has(p.id)).length,
    term: leaving.length,
  };

  // One row per phase: terminated (red), hired (green), termination list (brown), Security (blue) + payroll left after the phase.
  const journeyRows = useMemo(() => {
    const post = new Map<string, number>();
    let cur = "";
    for (const [ph, label, v] of dash.journey) {
      if (ph) cur = ph;
      if (/post-phase/i.test(label)) post.set(cur, v);
    }
    const order = (x: string) => (/Security/.test(x) ? 99 : Number(x.replace(/\D/g, "")) || 98);
    return [...impact].sort((a, b) => order(a.phase) - order(b.phase)).map((r) => ({ ...r, post: post.get(r.phase) }));
  }, [impact, dash]);

  const topProject = byProject[0];
  const saudiNow = Math.round((sz.directSaudi / sz.directTotal) * 100);

  const insights: { icon: LucideIcon; tone: string; text: React.ReactNode }[] = [
    {
      icon: TrendingDown,
      tone: MINT,
      text: (
        <>
          Monthly HSE payroll came down from <b>{SAR(start)}</b> to <b>{SAR(now)}</b> — a saving of <b>{SAR(saved)}</b> a month
          ({Math.round((saved / start) * 100)}%), about <b>{SAR(saved * 12)}</b> a year.
        </>
      ),
    },
    {
      icon: Crown,
      tone: GOLD,
      text: (
        <>
          <b>{stars.length}</b> top-rated people (A / A+) are paid at least 15% below the usual salary for their job title — the first names to
          look at for an increment.
        </>
      ),
    },
    {
      icon: CalendarClock,
      tone: PEACH,
      text: (
        <>
          <b>{watch.length}</b> people rated C or D have contracts ending within 4 months — a natural point to decide on renewal.
        </>
      ),
    },
    {
      icon: Users,
      tone: LILAC,
      text: (
        <>
          {proj ? (
            <>
              Saudis are <b>{saudiNow}%</b> of the {proj} team ({sz.directSaudi} of {active.length}).
            </>
          ) : (
            <>
              Saudis are <b>{saudiNow}%</b> of the direct team ({sz.directSaudi} of {sz.directTotal}). <b>{saudiGap}</b> more are needed to reach the
              target of {sz.target}. {dash.upcomingHires.length} more people are lined up to join.
            </>
          )}
        </>
      ),
    },
    {
      icon: Wallet,
      tone: ROSE,
      text: (
        <>
          {topProject ? (
            <>
              {proj ? (
                <>
                  <b>{topProject.name}</b> costs <b>{SAR(topProject.pay)}</b> a month with {topProject.n} people (security team included).{" "}
                </>
              ) : (
                <>
                  <b>{topProject.name}</b> has the largest payroll ({SAR(topProject.pay)}, {Math.round((topProject.pay / byProject.reduce((t, x) => t + x.pay, 0)) * 100)}% of
                  the total) with {topProject.n} people.{" "}
                </>
              )}
            </>
          ) : null}
          The phase 9 list ({leaving.length} people) frees <b>{SAR(leavingSaving)}</b> a month, against <b>{SAR(upcomingHires)}</b> for the
          upcoming hires.
        </>
      ),
    },
    {
      icon: Heart,
      tone: "#60a5fa",
      text: (
        <>
          The increment list ({increments.length} people) would cost <b>{SAR(incCost)}</b> a month — an average raise of{" "}
          <b>{Math.round(incPct * 100)}%</b>.
        </>
      ),
    },
  ];
  if (iqamaDue.length) {
    insights.push({
      icon: IdCard,
      tone: ROSE,
      text: (
        <>
          <b>{iqamaDue.length}</b> Iqamas are expired or expire within 30 days — worth a reminder to HR.
        </>
      ),
    });
  }

  const [endWin, setEndWin] = useState(3); // months; 0 = every contract with a date
  const [tab, setTab] = useState<"team" | "stars" | "renewals" | "increments" | "leaving">("team");

  /** Print the whole page (everything above the lists / Excel table) on A4 portrait, without the sidebar / top bar.
   *  one column, text only slightly reduced, and cards are not cut between pages. */
  const printScreen = () => {
    const root = document.documentElement;
    root.classList.add("print-screen");
    const page = document.createElement("style");
    page.textContent = "@page { size: A4 portrait; margin: 8mm; }";
    document.head.appendChild(page);
    const done = () => {
      root.classList.remove("print-screen");
      page.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 250);
  };

  return (
    <div
      className={`print-root ${montserrat.className} relative -m-4 min-h-screen overflow-hidden p-4 sm:-m-6 sm:p-8`}
      style={{
        color: INK,
        background:
          "radial-gradient(900px 500px at 0% 0%, #2a1a10 0%, transparent 60%), radial-gradient(800px 500px at 100% 10%, #14161d 0%, transparent 60%), radial-gradient(700px 500px at 50% 100%, #1d150f 0%, transparent 60%), #0c0c0e",
      }}
    >

      {/* ---- Hello ---- */}
      <header className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={`text-sm font-extrabold uppercase tracking-[0.25em] text-[#f36f24]`}>Hello, {first}</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[#f4f4f5] sm:text-3xl">HSE Team Insights</h1>
          <p className="mt-1 text-sm text-[#a1a1aa]">
            From <b>{dash.source.file}</b> · data as of {fmtDate(dash.source.asOf)}
            {updated ? ` · loaded ${fmtDate(updated)}` : ""}
          </p>
        </div>
        <div className="print-hide flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-full border border-[#34343c] bg-[#1d1d22] px-4 py-1.5 text-xs font-extrabold text-[#ff8a3d] shadow-sm">
            <Flower2 className="h-4 w-4" />
            PROJECT
            <select
              value={proj}
              onChange={(e) => setProj(e.target.value)}
              className="rounded-full bg-[#1f1f24] px-3 py-1 text-[13px] font-bold text-[#f4f4f5] outline-none focus:ring-2 focus:ring-[#ffb27a]"
            >
              <option value="">All projects</option>
              {projectList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <span className="flex items-center gap-2 rounded-full border border-[#34343c] bg-[#17171b] px-4 py-2 text-xs font-bold text-[#ff8a3d] shadow-sm">
            <LockKeyhole className="h-4 w-4" />
            Private · locks after 10 min idle
          </span>
          <button type="button" onClick={printScreen} className="flex items-center gap-1.5 rounded-full border border-[#34343c] bg-[#1d1d22] px-4 py-2 text-xs font-extrabold text-[#f4f4f5] shadow-sm hover:border-[#f36f24]">
            <Printer className="h-4 w-4 text-[#ff8a3d]" /> Print
          </button>
          <button type="button" onClick={onLock} className="rounded-full bg-gradient-to-r from-[#f36f24] to-[#ff8a3d] px-4 py-2 text-xs font-extrabold text-white shadow-md">
            Lock now
          </button>
        </div>
      </header>

      {/* ---- Headline cards ---- */}
      <section className="relative z-10 mt-6 grid gap-4 sm:grid-cols-3">
        <Kpi icon={Wallet} label="Current Payroll" value={K(payroll)} sub={`SAR / month · avg ${K(avg)} per person`} tint={LILAC} />
        <Kpi icon={TrendingDown} label="Total Reductions" value={K(reductions)} sub={`all terminations + Security · SAR / month${proj ? " · all projects" : ""}`} tint={MINT} />
        <Kpi icon={Sparkles} label="Financial Impact (Fired – Hired)" value={K(fiNet)} sub="SAR / month · fired minus hired" tint={PEACH} />
      </section>
      <section className="relative z-10 mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={Users} label="Active Members" value={String(shown.length)} sub={`includes ${leaving.length} still to leave (phase 9 list)`} tint={ROSE} />
        <Kpi
          icon={Flower2}
          label="Saudization %"
          value={`${saudiNow}%`}
          sub={proj ? `${sz.directSaudi} of ${active.length} in ${proj}` : `${sz.directSaudi} / ${sz.target} target`}
          tint={GOLD}
          ring={proj ? sz.directSaudi / sz.directTotal : sz.directSaudi / sz.target}
        />
        <Kpi icon={IdCard} label="Iqamas" value={String(iqamaDue.length)} sub="expired or due within 30 days" tint="#60a5fa" />
        <Kpi icon={CalendarClock} label="Contracts ending within 90 to 61 days" value={String(contracts61to90.length)} sub="need a decision" tint={PEACH} />
      </section>

      {/* ---- Insights ---- */}
      <section className={`relative z-10 mt-6 p-6 ${CARD}`}>
        <h2 className={H2}>
          <Lightbulb className="h-5 w-5 text-[#f36f24]" /> What the numbers say
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {insights.map((it, i) => (
            <div key={i} className="flex gap-3 rounded-2xl border border-[#2e2e35] bg-gradient-to-br from-[#1b1b20] to-[#141417] p-4 text-[14px] leading-relaxed">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: it.tone + "33", color: it.tone }}>
                <it.icon className="h-5 w-5" />
              </span>
              <p>{it.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- Headcount + career review ---- */}
      <section className="relative z-10 mt-6 grid gap-6 lg:grid-cols-2">
        {(() => {
          const table = (title: string, col: string, rows: [string, number][]) => (
            <div className={`p-6 ${CARD}`}>
              <h2 className={H2}>{title}</h2>
              <table className="mt-3 w-full text-[13px]">
                <thead>
                  <tr className="text-start text-[11px] font-bold uppercase tracking-wider text-[#a1a1aa]">
                    <th className="pb-2 text-start">{col}</th>
                    <th className="pb-2 text-end">Number</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([k, n]) => (
                    <tr key={k} className="border-t border-[#2e2e35]">
                      <td className="py-1.5 font-semibold text-[#f4f4f5]">{k}</td>
                      <td className={`py-1.5 text-end font-extrabold tabular-nums ${n ? "text-[#f4f4f5]" : "text-[#52525b]"}`}>{n}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-[#f36f24]/60">
                    <td className="py-1.5 font-bold text-[#ff8a3d]">Total</td>
                    <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{shown.length}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
          return (
            <>
              {table("Headcount per position", "Position", headPos)}
              <div className="flex flex-col gap-6 [&>*:last-child]:flex-1 print:block print:space-y-6">
                {table("Headcount per sponsorship", "Sponsorship", headSpon)}
                <div className={`flex flex-col p-6 ${CARD}`}>
                  <h2 className={H2}>
                    <Users className="h-5 w-5 text-[#60a5fa]" /> Employee Career &amp; Status Review
                  </h2>
                  <div className="mt-4 grid flex-1 gap-4 sm:grid-cols-2">
                    {[
                      ["Eligible for Promotion", career.promo],
                      ["Eligible for Increment", career.inc],
                      ["Eligible for Promotion and Increment", career.both],
                      ["On Termination List", career.term],
                    ].map(([k, n]) => (
                      <div key={k as string} className="flex flex-col justify-between rounded-xl border border-[#2e2e35] bg-[#1b1b20] p-5">
                        <p className="text-[14px] font-semibold text-[#f4f4f5]">{k}</p>
                        <p className="mt-4 text-4xl font-extrabold tabular-nums text-[#ff8a3d]">{n}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[11px] text-[#a1a1aa]">Increment = on the recommended-increments list. Promotion = ticked in a person’s Edit window (Team tab).</p>
                </div>
              </div>
            </>
          );
        })()}
      </section>

      {/* ---- Payroll journey + projects ---- */}
      <section className="relative z-10 mt-6 grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6 [&>*:last-child]:flex-1 print:block print:space-y-6">
        <div className={`p-6 ${CARD}`}>
          <h2 className={H2}>
            <TrendingDown className="h-5 w-5 text-[#34d399]" /> Payroll journey (per month{proj ? " · all projects" : ""})
          </h2>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-[1fr_70px] items-center gap-3 text-[13px]">
              <div>
                <p className="font-bold text-[#f4f4f5]">Payroll 2025</p>
                <span className="mt-1 block h-3.5 overflow-hidden rounded-full bg-[#1f1f24]">
                  <span className="block h-full rounded-full" style={{ width: "100%", background: PLUM }} />
                </span>
              </div>
              <span className="text-right font-bold tabular-nums">{K(start)}</span>
            </div>
            {journeyRows.map((r) => {
              const w = (v?: number) => `${Math.min(100, ((v ?? 0) / start) * 100)}%`;
              const net = (r.hired ?? 0) - (r.terminated ?? 0) - (r.list ?? 0) - (r.security ?? 0);
              return (
                <div key={r.phase}>
                  <div className="grid grid-cols-[1fr_70px] items-center gap-3 text-[13px]">
                    <div>
                      <p className="font-bold text-[#f4f4f5]">
                        {r.phase.replace("Security transfer", "Moved to Security")}
                        <span className="font-semibold text-[#a1a1aa]"> · {r.n} {r.n === 1 ? "person" : "people"}{r.phase === "Phase 9" ? " (termination list)" : ""}</span>
                      </p>
                      <span className="mt-1 flex h-3.5 overflow-hidden rounded-full bg-[#1f1f24]">
                        {r.terminated ? <span className="h-full" style={{ width: w(r.terminated), background: "#ef4444" }} /> : null}
                        {r.list ? <span className="h-full" style={{ width: w(r.list), background: "#c2410c" }} /> : null}
                        {r.security ? <span className="h-full" style={{ width: w(r.security), background: LILAC }} /> : null}
                        {r.hired ? <span className="h-full" style={{ width: w(r.hired), background: "#22c55e" }} /> : null}
                      </span>
                    </div>
                    <span className="text-right font-bold tabular-nums">
                      {net > 0 ? "+" : "−"}
                      {K(Math.abs(net))}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#a1a1aa]">
                    {r.terminated ? <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#ef4444]" />Terminated <b className="text-[#f4f4f5]">{SAR(r.terminated)}</b></span> : null}
                    {r.list ? <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#c2410c]" />Termination list <b className="text-[#f4f4f5]">{SAR(r.list)}</b></span> : null}
                    {r.security ? <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: LILAC }} />Security <b className="text-[#f4f4f5]">{SAR(r.security)}</b></span> : null}
                    {r.hired ? <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#22c55e]" />Hired <b className="text-[#f4f4f5]">{SAR(r.hired)}</b></span> : null}
                  </div>
                  {r.post ? (
                    <div className="mt-2 grid grid-cols-[1fr_70px] items-center gap-3 text-[12px]">
                      <div>
                        <p className="font-semibold text-[#d4d4d8]">Post-{r.phase} payroll</p>
                        <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-[#1f1f24]">
                          <span className="block h-full rounded-full" style={{ width: w(r.post), background: PLUM }} />
                        </span>
                      </div>
                      <span className="text-right font-bold tabular-nums">{K(r.post)}</span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center text-[12px]">
            {phases.slice(0, 9).length > 0 && (
              <>
                <Mini label="People let go (all phases)" value={String(phases.filter((p) => /^Phase/.test(p.phase)).reduce((s, p) => s + p.n, 0))} />
                <Mini label="Hired since" value={String(dash.hired.length)} />
                <Mini label="Moved to Security" value={String(phases.find((p) => /Security/.test(p.phase))?.n ?? 0)} />
              </>
            )}
          </div>
        </div>
        <div className={`flex flex-col p-6 ${CARD}`}>
          <h2 className={H2}>
            <CalendarClock className="h-5 w-5 text-[#fbbf24]" /> Contracts ending — next 12 months
          </h2>
          <div className="mt-3 min-h-[250px] flex-1 print:h-[300px] print:flex-none">
            <ResponsiveContainer>
              <BarChart data={contractMonths}>
                <CartesianGrid vertical={false} stroke="#2e2e35" />
                <XAxis dataKey="m" tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip content={<Tip render={(d) => `${d.m}: ${d.top} A-rated · ${d.mid} B-rated · ${d.low} C/D`} />} cursor={{ fill: "#1f1f24" }} />
                <Bar dataKey="top" stackId="a" fill={MINT} />
                <Bar dataKey="mid" stackId="a" fill={LILAC} />
                <Bar dataKey="low" stackId="a" fill={PEACH} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Legend items={[["A-rated", MINT], ["B-rated", LILAC], ["C / D", PEACH]]} />
          <table className="mt-4 w-full text-[13px]">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wider text-[#a1a1aa]">
                <th className="pb-2 text-start">Month</th>
                <th className="pb-2 text-end" style={{ color: MINT }}>A-rated</th>
                <th className="pb-2 text-end" style={{ color: LILAC }}>B-rated</th>
                <th className="pb-2 text-end" style={{ color: PEACH }}>C / D</th>
                <th className="pb-2 text-end">Total</th>
              </tr>
            </thead>
            <tbody>
              {contractMonths.map((r) => (
                <tr key={r.m} className="border-t border-[#2e2e35]">
                  <td className="py-1.5 font-semibold text-[#f4f4f5]">{r.m}</td>
                  {[r.top, r.mid, r.low].map((n, i) => (
                    <td key={i} className={`py-1.5 text-end font-bold tabular-nums ${n ? "text-[#f4f4f5]" : "text-[#52525b]"}`}>{n}</td>
                  ))}
                  <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{r.top + r.mid + r.low}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-[#f36f24]/60">
                <td className="py-1.5 font-bold text-[#ff8a3d]">Total</td>
                <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{contractMonths.reduce((a, r) => a + r.top, 0)}</td>
                <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{contractMonths.reduce((a, r) => a + r.mid, 0)}</td>
                <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{contractMonths.reduce((a, r) => a + r.low, 0)}</td>
                <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{contractMonths.reduce((a, r) => a + r.top + r.mid + r.low, 0)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        </div>

        <div className="flex flex-col gap-6 [&>*:last-child]:flex-1 print:block print:space-y-6">
          <div className={`p-6 print:![break-inside:auto] ${CARD}`}>
            <h2 className={H2}>
              <Wallet className="h-5 w-5 text-[#60a5fa]" /> Payroll by project &amp; team
            </h2>
            <Legend items={OCCUPANCIES.filter((o) => byProject.some((p) => p.parts[o.key])).map((o) => [o.label, o.color])} />
            <div className="mt-3 space-y-3">
              {byProject.map((p) => {
                const max = byProject[0]?.pay || 1;
                return (
                  <div key={p.name}>
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="font-bold text-[#f4f4f5]">
                        {p.name} <span className="font-semibold text-[#a1a1aa]">· {p.n} people</span>
                      </span>
                      <span className="font-extrabold tabular-nums text-[#f4f4f5]">{SAR(p.pay)}</span>
                    </div>
                    <div className="mt-1 flex h-4 overflow-hidden rounded-full bg-[#1f1f24]" style={{ width: `${Math.max(8, (p.pay / max) * 100)}%` }}>
                      {OCCUPANCIES.filter((o) => p.parts[o.key]).map((o) => (
                        <span
                          key={o.key}
                          title={`${o.label}: ${SAR(p.parts[o.key].pay)} (${Math.round((p.parts[o.key].pay / p.pay) * 100)}%) · ${p.parts[o.key].n} people`}
                          className="h-full"
                          style={{ width: `${(p.parts[o.key].pay / p.pay) * 100}%`, background: o.color }}
                        />
                      ))}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[#a1a1aa]">
                      {OCCUPANCIES.filter((o) => p.parts[o.key]).map((o) => (
                        <span key={o.key} className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full" style={{ background: o.color }} />
                          {o.label} <b className="text-[#f4f4f5]">{Math.round((p.parts[o.key].pay / p.pay) * 100)}%</b> · {SAR(p.parts[o.key].pay)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className={`p-6 ${CARD}`}>
            <h2 className={H2}>
              <Flower2 className="h-5 w-5 text-[#f36f24]" /> Nationalities
            </h2>
            <div className="relative mt-2 h-[230px]">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byNationality} dataKey="value" nameKey="name" innerRadius={62} outerRadius={95} paddingAngle={3} cornerRadius={8} stroke="none">
                    {byNationality.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<Tip render={(d) => `${d.name}: ${d.value}`} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-3xl font-black text-[#f4f4f5]">{shown.length}</p>
                  <p className="text-[11px] font-semibold text-[#a1a1aa]">people</p>
                </div>
              </div>
            </div>
            <table className="mt-4 w-full text-[13px]">
              <thead>
                <tr className="text-start text-[11px] font-bold uppercase tracking-wider text-[#a1a1aa]">
                  <th className="pb-2 text-start">Nationality</th>
                  <th className="pb-2 text-end">Number</th>
                </tr>
              </thead>
              <tbody>
                {byNationality.map((n, i) => (
                  <tr key={n.name} className="border-t border-[#2e2e35]">
                    <td className="py-1.5 font-semibold text-[#f4f4f5]">
                      <span className="me-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: PALETTE[i % PALETTE.length] }} />
                      {n.name}
                    </td>
                    <td className="py-1.5 text-end font-extrabold tabular-nums text-[#f4f4f5]">{n.value}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#f36f24]/60">
                  <td className="py-1.5 font-bold text-[#ff8a3d]">Total</td>
                  <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{shown.length}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ---- People ---- */}
      <section className="relative z-10 mt-6 grid gap-6 lg:grid-cols-2">
        <div className={`flex flex-col p-6 ${CARD}`}>
          <h2 className={H2}>
            <Crown className="h-5 w-5 text-[#d9a441]" /> Evaluation &amp; average salary
          </h2>
          <div className="mt-4 flex flex-1 flex-col justify-between gap-2">
            {byGrade.map((g) => (
              <div key={g.grade} className="grid grid-cols-[86px_1fr_110px] items-center gap-2 text-[13px]">
                <span className="font-bold">{g.grade}</span>
                <span className="h-3 overflow-hidden rounded-full bg-[#1f1f24]">
                  <span className="block h-full rounded-full" style={{ width: `${(g.n / Math.max(...byGrade.map((x) => x.n))) * 100}%`, background: gradeColor(g.grade) }} />
                </span>
                <span className="text-right tabular-nums text-[#a1a1aa]">
                  <b className="text-[#f4f4f5]">{g.n}</b> · {K(g.avg)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={`flex flex-col p-6 ${CARD}`}>
          <h2 className={H2}>
            <Sparkles className="h-5 w-5 text-[#60a5fa]" /> Pay vs performance
          </h2>
          <div className="mt-3 min-h-[240px] flex-1">
            <ResponsiveContainer>
              <BarChart data={[...payRows].reverse()} margin={{ top: 22, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#2e2e35" />
                <XAxis dataKey="grade" tick={{ fill: "#d4d4d8", fontSize: 12, fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => K(v)} tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} width={38} />
                <Tooltip
                  cursor={{ fill: "#1f1f24" }}
                  content={<Tip render={(d) => `${d.grade}: lowest ${SAR(d.min)} · middle ${SAR(d.med)} · highest ${SAR(d.max)} · ${d.n} people`} />}
                />
                <Bar dataKey="med" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {[...payRows].reverse().map((r) => (
                    <Cell key={r.grade} fill={gradeColor(r.grade)} fillOpacity={0.9} />
                  ))}
                  <LabelList dataKey="med" position="top" formatter={(v: unknown) => K(Number(v))} style={{ fill: "#f4f4f5", fontSize: 12, fontWeight: 800 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="mt-4 w-full text-[13px]">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wider text-[#a1a1aa]">
                <th className="pb-2 text-start">Grade</th>
                <th className="pb-2 text-end">People</th>
                <th className="pb-2 text-end">Lowest</th>
                <th className="pb-2 text-end">Middle (median)</th>
                <th className="pb-2 text-end">Highest</th>
              </tr>
            </thead>
            <tbody>
              {payRows.map((r) => (
                <tr key={r.grade} className="border-t border-[#2e2e35]">
                  <td className="py-1.5 font-bold" style={{ color: gradeColor(r.grade) }}>{r.grade}</td>
                  <td className="py-1.5 text-end font-semibold tabular-nums text-[#f4f4f5]">{r.n}</td>
                  <td className="py-1.5 text-end tabular-nums text-[#d4d4d8]">{Math.round(r.min).toLocaleString("en-US")}</td>
                  <td className="py-1.5 text-end font-extrabold tabular-nums text-[#ff8a3d]">{Math.round(r.med).toLocaleString("en-US")}</td>
                  <td className="py-1.5 text-end tabular-nums text-[#d4d4d8]">{Math.round(r.max).toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] text-[#a1a1aa]">Bars show the middle (median) monthly salary for each grade, in SAR. The director is left out so the scale stays readable.</p>
        </div>
      </section>

      {/* ---- Lists ---- */}
      <section className={`print-hide relative z-10 mt-6 p-6 ${CARD}`}>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["team", `Team (${shown.length})`],
              ["stars", `Hidden stars (${stars.length})`],
              ["renewals", `Contracts & renewals (${contracts90.length + rowsOf(dash.renewals).filter((r) => inProj(r.project)).length})`],
              ["increments", `Increments (${increments.length})`],
              ["leaving", `Termination (${leaving.length + removedPeople.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-full px-4 py-2 text-[13px] font-bold transition ${
                tab === k ? "bg-gradient-to-r from-[#f36f24] to-[#ff8a3d] text-white shadow-md" : "bg-[#1f1f24] text-[#d4d4d8] hover:bg-[#34343c]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-5">
          {tab === "team" && <TeamTable people={shown} onSaveMany={saveMany} />}
          {tab === "stars" && (
            <SimpleTable
              note="A / A+ rated, paid at least 15% below the median salary of the same job title."
              cols={["Name", "Project", "Title", "Grade", "Salary", "Title median", "Gap"]}
              rows={stars.map((p) => {
                const m = titleMedian.get(p.title) ?? 0;
                return [p.name, p.project, p.title, <GradePill key="g" g={p.grade} />, SAR(p.salary), SAR(m), `−${Math.round((1 - p.salary / m) * 100)}%`];
              })}
            />
          )}
          {tab === "renewals" && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#a1a1aa]">Contracts ending within</span>
                {[1, 2, 3, 4, 5, 6, 9, 12, 0].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setEndWin(m)}
                    className={`rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition ${
                      endWin === m ? "border-[#f36f24] bg-[#f36f24] text-white" : "border-[#34343c] bg-[#1d1d22] text-[#d4d4d8] hover:border-[#f36f24]"
                    }`}
                  >
                    {m === 0 ? "All" : m === 12 ? "1 year" : `${m} month${m > 1 ? "s" : ""}`}
                  </button>
                ))}
              </div>
              <SimpleTable
                note={`Contracts ending ${endWin === 0 ? "at any date" : `within ${endWin} month${endWin > 1 ? "s" : ""}`}, expired ones included (from the team list).`}
                cols={["Name", "Project", "Title", "Grade", "Salary", "Contract ends", "Days"]}
                rows={active
                  .filter((p) => endWithin(p.contractEnd))
                  .sort((a, b) => (daysTo(a.contractEnd) ?? 0) - (daysTo(b.contractEnd) ?? 0))
                  .map((p) => [p.name, p.project, p.title, <GradePill key="g" g={p.grade} />, SAR(p.salary), fmtDate(p.contractEnd), <Days key="d" d={daysTo(p.contractEnd)} />])}
              />
              <div className="mt-6" />
              <SimpleTable
                note="Contract renewal sheet — evaluations still to be filled."
                cols={["Name", "Project", "Title", "Sponsor", "Salary", "Ends", "Manager", "Soheb", "Rabih"]}
                rows={rowsOf(dash.renewals).filter((r) => inProj(r.project) && endWithin((r.end as string) ?? null)).map((r) => [
                  String(r.name),
                  String(r.project),
                  String(r.title),
                  String(r.sponsor),
                  SAR(Number(r.salary)),
                  fmtDate(r.end as string),
                  String(r.mgr ?? "—"),
                  String(r.soheb ?? "—"),
                  String(r.rabih ?? "—"),
                ])}
              />
            </>
          )}
          {tab === "increments" && (
            <>
              <SimpleTable
                note={`Total extra cost ${SAR(incCost)} a month · average raise ${Math.round(incPct * 100)}%.`}
                cols={["Name", "Project", "Title", "Salary", "Recommended", "Raise"]}
                rows={increments.map((r) => [
                  String(r.name),
                  String(r.project),
                  String(r.title),
                  SAR(Number(r.salary)),
                  SAR(Number(r.recommended)),
                  `+${Math.round((Number(r.recommended) / Number(r.salary) - 1) * 100)}%`,
                ])}
              />
              {rowsOf(dash.hsemIncrements).length > 0 && (
                <div className="mt-6 grid gap-3 md:grid-cols-2">
                  {rowsOf(dash.hsemIncrements).map((r, i) => (
                    <div key={i} className="rounded-2xl border border-[#2e2e35] bg-[#17171b] p-4 text-[13px]">
                      <p className="font-extrabold text-[#f4f4f5]">
                        {String(r.name)} · {String(r.project)}
                      </p>
                      <p className="mt-1 font-semibold text-[#f36f24]">
                        {SAR(Number(r.salary))} → {SAR(Number(r.recommended))} · recommended by {String(r.by)}
                      </p>
                      <p className="mt-2 leading-relaxed text-[#d4d4d8]">{String(r.why ?? "")}</p>
                      {r.note ? <p className="mt-2 text-[12px] italic text-[#a1a1aa]">{String(r.note)}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {tab === "leaving" && (
            <TerminationPanel
              active={active}
              listed={leaving}
              left={removedPeople.filter((p) => inProj(p.project))}
              saving={leavingSaving}
              onSaveMany={saveMany}
            />
          )}
        </div>
      </section>

    </div>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function Kpi({ icon: Icon, label, value, sub, tint, ring }: { icon: LucideIcon; label: string; value: string; sub: string; tint: string; ring?: number }) {
  return (
    <div className={`group relative overflow-hidden p-5 ${CARD} transition hover:-translate-y-1`}>
      <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-25 blur-xl transition group-hover:opacity-40" style={{ background: tint }} />
      <div className="flex items-center justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-2xl" style={{ background: tint + "2e", color: tint }}>
          <Icon className="h-5 w-5" />
        </span>
        {ring !== undefined && (
          <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" stroke="#2a2a30" strokeWidth="4" />
            <circle cx="18" cy="18" r="15" fill="none" stroke={tint} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${Math.min(1, ring) * 94.2} 94.2`} />
          </svg>
        )}
      </div>
      <p className="mt-3 text-[28px] font-black leading-none text-[#f4f4f5]">{value}</p>
      <p className="mt-1.5 text-[12px] font-bold uppercase tracking-wide text-[#ff8a3d]">{label}</p>
      <p className="text-[12px] text-[#a1a1aa]">{sub}</p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#1a1a1e] px-2 py-3">
      <p className="text-xl font-black text-[#f4f4f5]">{value}</p>
      <p className="text-[11px] font-semibold text-[#a1a1aa]">{label}</p>
    </div>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-2 flex gap-4 text-[12px]">
      {items.map(([l, c]) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Tip({ active, payload, render }: { active?: boolean; payload?: any[]; render: (d: any) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#34343c] bg-[#1d1d22] px-3 py-2 text-[12px] font-semibold text-[#f4f4f5] shadow-lg">{render(payload[0].payload)}</div>
  );
}

function GradePill({ g }: { g: string }) {
  return (
    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold" style={{ background: gradeColor(g) + "40", color: INK }}>
      {g}
    </span>
  );
}

function Days({ d }: { d: number | null }) {
  if (d === null) return <>—</>;
  const c = d < 0 ? ROSE : d <= 30 ? "#f97316" : "#a1a1aa";
  return <b style={{ color: c }}>{d < 0 ? `${-d} days ago` : `${d} days`}</b>;
}

/** Plain text of a table cell (for the column filters). */
function cellText(n: React.ReactNode): string {
  if (n === null || n === undefined || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(cellText).join("");
  if (typeof n === "object" && "props" in n) {
    const p = (n as React.ReactElement).props as Record<string, unknown>;
    if (typeof p.g === "string") return p.g; // GradePill
    if ("d" in p) {
      const d = p.d as number | null; // Days
      return d === null ? "" : d < 0 ? `${-d} days ago` : `${d} days`;
    }
    return cellText(p.children as React.ReactNode);
  }
  return "";
}

function SimpleTable({ cols, rows, note }: { cols: string[]; rows: React.ReactNode[][]; note?: string }) {
  const [shown, setShown] = useState(20);
  const [filters, setFilters] = useState<Record<number, string>>({});
  const texts = useMemo(() => rows.map((r) => r.map((c) => cellText(c).replace(/\s+/g, " ").trim())), [rows]);
  const options = useMemo(
    () => cols.map((_, j) => [...new Set(texts.map((t) => t[j]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }))),
    [cols, texts],
  );
  const active = Object.entries(filters).filter(([, v]) => v);
  const keep = rows
    .map((r, i) => ({ r, t: texts[i] }))
    .filter(({ t }) =>
      active.every(([j, v]) => {
        const cell = t[Number(j)] ?? "";
        return options[Number(j)].length <= 40 ? cell === v : cell.toLowerCase().includes(v.toLowerCase());
      }),
    );
  const more = keep.length - shown;
  const fsel =
    "w-full min-w-[90px] rounded-full border border-[#34343c] bg-[#1d1d22] px-2.5 py-1 text-[11px] font-semibold normal-case tracking-normal text-[#f4f4f5] outline-none focus:ring-2 focus:ring-[#ffb27a]";
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {note && <p className="text-[12px] font-semibold text-[#a1a1aa]">{note}</p>}
        {active.length > 0 && (
          <button type="button" onClick={() => setFilters({})} className="ml-auto rounded-full bg-[#1f1f24] px-3 py-1 text-[12px] font-bold text-[#ff8a3d]">
            Clear filters · {keep.length} of {rows.length}
          </button>
        )}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#2e2e35]">
        <table className="w-full whitespace-nowrap text-left text-[13px]">
          <thead className="bg-[#1f1f24] text-[11px] uppercase tracking-wide text-[#d4d4d8]">
            <tr>
              {cols.map((c) => (
                <th key={c} className="px-4 pt-3 pb-1.5 font-extrabold">
                  {c}
                </th>
              ))}
            </tr>
            <tr>
              {cols.map((c, j) => (
                <th key={c} className="px-3 pb-2.5">
                  {options[j].length === 0 ? null : options[j].length <= 40 ? (
                    <select value={filters[j] ?? ""} onChange={(e) => setFilters((f) => ({ ...f, [j]: e.target.value }))} className={fsel}>
                      <option value="">All</option>
                      {options[j].map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input value={filters[j] ?? ""} onChange={(e) => setFilters((f) => ({ ...f, [j]: e.target.value }))} placeholder="Filter…" className={fsel} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keep.length === 0 && (
              <tr>
                <td colSpan={cols.length} className="px-4 py-6 text-center text-[#a1a1aa]">
                  Nothing here.
                </td>
              </tr>
            )}
            {keep.slice(0, shown).map(({ r }, i) => (
              <tr key={i} className="border-t border-[#26262c] odd:bg-[#141417] even:bg-[#17171b] hover:bg-[#26262d]">
                {r.map((c, j) => (
                  <td key={j} className="px-4 py-2.5">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more > 0 && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => setShown((n) => n + 30)}
            className="rounded-full bg-gradient-to-r from-[#f36f24] to-[#ff8a3d] px-5 py-2 text-[13px] font-bold text-white shadow-sm"
          >
            Show more ({more} left)
          </button>
        </div>
      )}
    </div>
  );
}

/** Termination control: put someone on the termination list, mark them as left, or bring them back. */
function TerminationPanel({ active, listed, left, saving, onSaveMany }: { active: Person[]; listed: Person[]; left: Person[]; saving: number; onSaveMany: (changes: Record<number, Record<string, unknown>>) => Promise<number[]> }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (p: Person, status: string | null, ok: string) => async () => {
    setBusy(true);
    setMsg("");
    try {
      const failed = await onSaveMany({ [p.id]: { status } });
      setMsg(failed.length ? `Couldn’t update ${p.name} — please try again.` : `${p.name}: ${ok} — the whole page is updated.`);
      if (!failed.length) setQ("");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  };
  const toList = (p: Person) => set(p, "Termination Phase 9", "put on the termination list");
  const terminate = (p: Person) => set(p, REMOVED + (p.status ?? ""), "marked as terminated (left)");
  const toActive = (p: Person) => set(p, null, "back to active");
  const restore = (p: Person) => set(p, restoredStatus(p.status), "restored");
  const found = q.trim()
    ? active.filter((p) => !p.status && `${p.name} ${p.id}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6)
    : [];
  const btn = "rounded-lg px-3 py-1 text-[11px] font-bold disabled:opacity-50";
  const th = "px-3 py-2 text-left text-[11px] font-extrabold uppercase tracking-wide text-[#a1a1aa]";
  const table = (rows: Person[], actions: (p: Person) => React.ReactNode, empty: string) => (
    <div className="overflow-auto rounded-2xl border border-[#2e2e35]">
      <table className="w-full whitespace-nowrap text-left text-[13px]">
        <thead className="bg-[#1f1f24]">
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Project</th>
            <th className={th}>Grade</th>
            <th className={th}>Sponsor</th>
            <th className={`${th} text-right`}>Salary</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-5 text-center text-[#a1a1aa]">{empty}</td>
            </tr>
          )}
          {rows.map((p) => (
            <tr key={p.id} className="border-t border-[#26262c] odd:bg-[#141417] even:bg-[#17171b]">
              <td className="px-3 py-2 font-bold text-[#f4f4f5]">{p.name}</td>
              <td className="px-3 py-2">{p.project}</td>
              <td className="px-3 py-2"><GradePill g={p.grade} /></td>
              <td className="px-3 py-2">{p.sponsor}</td>
              <td className="px-3 py-2 text-right tabular-nums">{SAR(p.salary)}</td>
              <td className="px-3 py-2"><span className="flex justify-end gap-2">{actions(p)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <div className="space-y-6">
      {msg && <p className={`text-[13px] font-semibold ${msg.includes("Couldn’t") ? "text-red-400" : "text-[#34d399]"}`}>{msg}</p>}

      <div className="rounded-xl border border-[#2e2e35] bg-[#17171b] p-4">
        <p className="mb-2 text-[13px] font-bold text-[#d4d4d8]">Add someone — type a name or ID</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search active people…" className="w-full max-w-md rounded-full border border-[#34343c] bg-[#1d1d22] px-4 py-2 text-[13px] text-[#f4f4f5] outline-none focus:ring-2 focus:ring-[#ffb27a]" />
        {found.length > 0 && (
          <ul className="mt-3 divide-y divide-[#26262c]">
            {found.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2 text-[13px]">
                <span className="font-bold text-[#f4f4f5]">{p.name}</span>
                <span className="text-[#a1a1aa]">{p.project} · {p.title} · {SAR(p.salary)}</span>
                <span className="ml-auto flex gap-2">
                  <button type="button" disabled={busy} onClick={toList(p)} className={`${btn} border border-[#f36f24]/60 text-[#ff8a3d] hover:bg-[#f36f24]/15`}>Add to termination list</button>
                  <button type="button" disabled={busy} onClick={terminate(p)} className={`${btn} bg-red-500/80 text-white`}>Mark terminated</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-[14px] font-extrabold text-[#f4f4f5]">On the termination list ({listed.length}) <span className="font-semibold text-[#a1a1aa]">· still working · monthly salaries {SAR(saving)}</span></h3>
        {table(
          listed,
          (p) => (
            <>
              <button type="button" disabled={busy} onClick={terminate(p)} className={`${btn} bg-red-500/80 text-white`}>Mark terminated</button>
              <button type="button" disabled={busy} onClick={toActive(p)} className={`${btn} border border-[#34343c] text-[#d4d4d8] hover:bg-white/10`}>Remove from list</button>
            </>
          ),
          "Nobody is on the list.",
        )}
      </div>

      <div>
        <h3 className="mb-2 text-[14px] font-extrabold text-[#f4f4f5]">Terminated — left ({left.length}) <span className="font-semibold text-[#a1a1aa]">· out of the headcount and payroll, counted in cost reduction</span></h3>
        {table(
          left,
          (p) => (
            <button type="button" disabled={busy} onClick={restore(p)} className={`${btn} bg-[#f36f24] text-white`}>Restore</button>
          ),
          "Nobody has left yet.",
        )}
      </div>
    </div>
  );
}

type Draft = Record<string, string | boolean>;

function restoredStatus(s: string | null) {
  const o = (s ?? "").slice(REMOVED.length);
  return o === "" ? null : o;
}

/** The team list as a spreadsheet: every cell can be typed into, then "Save all changes" updates the whole page at once. */
function TeamTable({ people, onSaveMany }: { people: Person[]; onSaveMany: (changes: Record<number, Record<string, unknown>>) => Promise<number[]> }) {
  const [q, setQ] = useState("");
  const [project, setProject] = useState("");
  const [grade, setGrade] = useState("");
  const [sort, setSort] = useState<"salary" | "contract" | "name">("salary");
  const [colFilter, setColFilter] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const projects = [...new Set(people.map((p) => p.project))].sort();
  const grades = [...new Set(people.map((p) => p.grade))].sort((a, b) => (GRADE_ORDER.indexOf(a) + 99) % 99 - (GRADE_ORDER.indexOf(b) + 99) % 99);

  const orig = (p: Person, k: string): string | boolean => {
    if (k === "promo") return !!p.promo;
    const v = (p as unknown as Record<string, unknown>)[k];
    if (v == null) return "";
    return k === "contractEnd" || k === "iqamaEnd" ? String(v).slice(0, 10) : String(v);
  };
  const val = (p: Person, k: string) => (drafts[p.id] && k in drafts[p.id] ? drafts[p.id][k] : orig(p, k));
  const changed = (p: Person, k: string) => !!drafts[p.id] && k in drafts[p.id];
  function setCell(p: Person, k: string, v: string | boolean) {
    setMsg("");
    setDrafts((d) => {
      const row = { ...(d[p.id] ?? {}) };
      if (v === orig(p, k)) delete row[k];
      else row[k] = v;
      const out = { ...d };
      if (Object.keys(row).length) out[p.id] = row;
      else delete out[p.id];
      return out;
    });
  }
  const nChanges = Object.values(drafts).reduce((n, r) => n + Object.keys(r).length, 0);
  const nPeople = Object.keys(drafts).length;

  async function saveAll() {
    setBusy(true);
    setMsg("");
    const changes: Record<number, Record<string, unknown>> = {};
    for (const [id, row] of Object.entries(drafts)) {
      const f: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        if (k === "promo") f.promo = v ? 1 : 0;
        else if (k === "salary") f.salary = Number(v) || 0;
        else f[k] = String(v).trim() === "" ? null : String(v).trim();
      }
      changes[Number(id)] = f;
    }
    try {
      const failed = await onSaveMany(changes);
      setDrafts(Object.fromEntries(Object.entries(drafts).filter(([id]) => failed.includes(Number(id)))));
      setMsg(failed.length ? `${failed.length} row(s) couldn’t be saved — they are still highlighted, try again.` : "All changes saved — the whole page is updated.");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }

  const COLS: { k: string; label: string; w: string; type?: "text" | "number" | "date" | "check"; list?: string[] }[] = [
    { k: "name", label: "Name", w: "min-w-[220px]" },
    { k: "project", label: "Project", w: "min-w-[140px]", list: projects },
    { k: "title", label: "Title", w: "min-w-[190px]", list: [...new Set(people.map((p) => p.title))].sort() },
    { k: "occupancy", label: "Team", w: "min-w-[110px]", list: [...new Set(people.map((p) => p.occupancy).filter(Boolean))].sort() },
    { k: "nationality", label: "Nationality", w: "min-w-[120px]", list: [...new Set(people.map((p) => p.nationality))].sort() },
    { k: "sponsor", label: "Sponsor", w: "min-w-[170px]", list: [...new Set(people.map((p) => p.sponsor))].sort() },
    { k: "grade", label: "Grade", w: "min-w-[100px]", list: GRADE_ORDER },
    { k: "salary", label: "Salary", w: "min-w-[110px]", type: "number" },
    { k: "contractEnd", label: "Contract ends", w: "min-w-[150px]", type: "date" },
    { k: "iqamaEnd", label: "Iqama ends", w: "min-w-[150px]", type: "date" },
    { k: "promo", label: "Promo", w: "min-w-[70px]", type: "check" },
  ];

  const list = people
    .filter((p) => (!project || p.project === project) && (!grade || p.grade === grade))
    .filter((p) => !q || `${p.name} ${p.id} ${p.title} ${p.nationality}`.toLowerCase().includes(q.toLowerCase()))
    .filter((p) => Object.entries(colFilter).every(([k, v]) => !v || String(orig(p, k) === true ? "yes" : orig(p, k) === false ? "no" : orig(p, k)).toLowerCase().includes(v.toLowerCase())))
    .sort((a, b) =>
      sort === "salary" ? b.salary - a.salary : sort === "name" ? a.name.localeCompare(b.name) : (daysTo(a.contractEnd) ?? 1e9) - (daysTo(b.contractEnd) ?? 1e9),
    );
  const sel = "rounded-full border border-[#34343c] bg-[#1d1d22] px-3 py-2 text-[13px] font-semibold text-[#f4f4f5] outline-none focus:ring-2 focus:ring-[#ffb27a]";
  const cell = "w-full bg-transparent px-3 py-2 text-[13px] text-[#f4f4f5] outline-none focus:bg-[#2a2420] focus:ring-1 focus:ring-inset focus:ring-[#f36f24]";

  function move(e: React.KeyboardEvent<HTMLElement>, r: number, c: number) {
    const d = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    const el = document.querySelector<HTMLElement>(`[data-r="${r + d}"][data-c="${c}"]`);
    if (el) {
      e.preventDefault();
      el.focus();
      if (el instanceof HTMLInputElement && el.type !== "checkbox" && el.type !== "date") el.select();
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-full border border-[#34343c] bg-[#1d1d22] px-3 py-2">
          <Search className="h-4 w-4 text-[#f36f24]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID, title…" className="w-52 bg-transparent text-[13px] outline-none" />
        </label>
        <select value={project} onChange={(e) => setProject(e.target.value)} className={sel}>
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select value={grade} onChange={(e) => setGrade(e.target.value)} className={sel}>
          <option value="">All grades</option>
          {grades.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={sel}>
          <option value="salary">Highest salary first</option>
          <option value="contract">Contract ending first</option>
          <option value="name">Name A–Z</option>
        </select>
        <span className="ml-auto text-[12px] font-semibold text-[#a1a1aa]">
          {list.length} people · {SAR(list.reduce((t, p) => t + (Number(val(p, "salary")) || 0), 0))} / month
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#2e2e35] bg-[#17171b] px-4 py-2.5 text-[13px]">
        <span className="font-semibold text-[#d4d4d8]">Click any cell and type, like Excel. Enter / ↑ ↓ move between rows. Then save everything once. (Terminations are in the Termination tab.)</span>
        {nChanges > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <b className="text-[#ff8a3d]">{nChanges} change{nChanges > 1 ? "s" : ""} in {nPeople} {nPeople > 1 ? "people" : "person"}</b>
            <button type="button" onClick={() => setDrafts({})} disabled={busy} className="rounded-lg px-3 py-1.5 font-semibold text-[#d4d4d8] hover:bg-white/10">Discard</button>
            <button type="button" onClick={saveAll} disabled={busy} className="rounded-lg bg-[#f36f24] px-4 py-1.5 font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save all changes"}</button>
          </span>
        )}
        {msg && <span className={`w-full text-[12px] font-semibold ${msg.startsWith("All") ? "text-[#34d399]" : "text-red-400"}`}>{msg}</span>}
      </div>

      <div className="max-h-[75vh] overflow-auto rounded-2xl border border-[#2e2e35]">
        <table className="w-full whitespace-nowrap border-separate border-spacing-0 text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-[#1f1f24] text-[11px] uppercase tracking-wide text-[#d4d4d8]">
            <tr>
              <th className="px-3 pt-3 pb-1.5 font-extrabold">ID</th>
              {COLS.map((c) => (
                <th key={c.k} className="px-3 pt-3 pb-1.5 font-extrabold">{c.label}</th>
              ))}
              <th className="px-3 pt-3 pb-1.5 font-extrabold">Contract in</th>
            </tr>
            <tr>
              <th className="px-2 pb-2.5" />
              {COLS.map((c) => (
                <th key={c.k} className="px-2 pb-2.5">
                  {c.type === "check" ? null : (
                    <input
                      value={colFilter[c.k] ?? ""}
                      onChange={(e) => setColFilter((f) => ({ ...f, [c.k]: e.target.value }))}
                      placeholder="Filter…"
                      className="w-full rounded-full border border-[#34343c] bg-[#1d1d22] px-2.5 py-1 text-[11px] font-semibold normal-case tracking-normal text-[#f4f4f5] outline-none focus:ring-2 focus:ring-[#ffb27a]"
                    />
                  )}
                </th>
              ))}
              <th className="px-2 pb-2.5" />
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr>
                <td colSpan={COLS.length + 2} className="px-4 py-6 text-center text-[#a1a1aa]">Nothing here.</td>
              </tr>
            )}
            {list.map((p, r) => (
              <tr key={p.id} className="odd:bg-[#141417] even:bg-[#17171b]">
                <td className="border-t border-[#26262c] px-3 py-1 text-[#a1a1aa]">
                  {p.id}
                  {p.status ? <span className="ms-2 rounded-full border border-[#f36f24]/60 bg-[#f36f24]/15 px-2 py-0.5 text-[10px] font-bold text-[#ff8a3d]">{p.status.replace(/^Termination /, "")}</span> : null}
                </td>
                {COLS.map((c, ci) => (
                  <td key={c.k} className={`border-t border-[#26262c] p-0 ${c.w} ${changed(p, c.k) ? "bg-[#f36f24]/20" : ""}`}>
                    {c.type === "check" ? (
                      <label className="flex h-full items-center justify-center py-2">
                        <input
                          type="checkbox"
                          data-r={r}
                          data-c={ci}
                          checked={!!val(p, c.k)}
                          onChange={(e) => setCell(p, c.k, e.target.checked)}
                          onKeyDown={(e) => move(e, r, ci)}
                          className="h-4 w-4 accent-[#f36f24]"
                        />
                      </label>
                    ) : (
                      <input
                        type={c.type ?? "text"}
                        data-r={r}
                        data-c={ci}
                        list={c.list ? `dl-${c.k}` : undefined}
                        value={String(val(p, c.k))}
                        onChange={(e) => setCell(p, c.k, e.target.value)}
                        onKeyDown={(e) => move(e, r, ci)}
                        className={`${cell} ${c.k === "name" ? "font-bold" : ""} ${c.type === "number" ? "text-right tabular-nums" : ""}`}
                      />
                    )}
                  </td>
                ))}
                <td className="border-t border-[#26262c] px-3 py-1">
                  <Days d={daysTo(String(val(p, "contractEnd")) || null)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {COLS.filter((c) => c.list).map((c) => (
          <datalist key={c.k} id={`dl-${c.k}`}>
            {c.list!.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        ))}
      </div>
    </div>
  );
}
