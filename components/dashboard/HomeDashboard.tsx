"use client";

/**
 * Dashboard page layout — built to the approved "First Fix HSE Department"
 * mockup: hero banner with headline stats, Latest Incidents + Trending HSE
 * Alerts on the left, Projects spotlight + Good Practices on the right, and
 * HSE Performance Trends + Top 3 Observations underneath.
 *
 * Purely presentational: every number arrives through `data`
 * (see lib/useHomeDashboard.ts).
 *
 * Note: avoid `bg-black/NN` / `bg-white/NN` classes in this file — the
 * "solid" morphism mode in globals.css forces those fully opaque. Overlays
 * use inline rgba styles instead.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudSunRain,
  CloudMoonRain,
  CloudMoon,
  Moon,
  GraduationCap,
  HardHat,
  Lightbulb,
  MapPin,
  Pause,
  Play,
  ShieldCheck,
  Sun,
  Thermometer,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  LTIFR_TARGET,
  TRIR_TARGET,
  type HomeDashboardData,
} from "@/lib/useHomeDashboard";
import { getProjectLocation } from "@/lib/projectLocations";
import PageTitle from "@/components/PageTitle";
import { GOOD_PRACTICE_POSTS, NEWS_POSTS, type GoodPracticePost, type NewsPost } from "@/lib/dashboardContent";
import { useDashboardPosts } from "@/lib/dashboardPosts";
import { useAuth } from "@/context/AuthContext";
import SlideModal, { type SlideItem } from "@/components/dashboard/SlideModal";

const ACCENT = "rgb(var(--brand-orange-rgb))";
const LTIFR_COLOR = "#4f8fd6";
const LSR_COLOR = "#3b82c4";
// Dark chart styling, same as the Injury / Incidents charts.
const GRID = "rgba(255,255,255,0.08)";
const TICK = { fontSize: 11, fill: "#d4d4d8" };
const TICK_MUTED = { fontSize: 11, fill: "#a1a1aa" };
const LABEL_FILL = "#e4e4e7";
const TOOLTIP_STYLE = { background: "#18181b", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, fontSize: 12, color: "#fff" };
const HERO_IMAGE = "/brand/dashboard-hero.jpg";
const SLIDE_INTERVAL_MS = 6000;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function formatDate(value: string | null, withTime = false) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const hasTime = withTime && /T\d{2}:\d{2}/.test(value) && !/T00:00(:00)?/.test(value);
  if (!hasTime) return date;
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} | ${time} hrs.`;
}


const INCIDENT_IMAGES: [RegExp, string][] = [
  [/near miss/i, "/brand/incidents/near-miss.png"],
  [/first aid/i, "/brand/incidents/first-aid.png"],
  [/medical/i, "/brand/incidents/medical.png"],
  [/restricted/i, "/brand/incidents/restricted.png"],
  [/lost time/i, "/brand/incidents/lost-time.png"],
  [/fatal/i, "/brand/incidents/fatality.png"],
  [/environment/i, "/brand/incidents/environmental.png"],
  [/recordable/i, "/brand/incidents/total-recordable.png"],
  [/dangerous|lsr|fire|property|traffic/i, "/brand/incidents/dangerous.png"],
];

function incidentImage(category: string) {
  return INCIDENT_IMAGES.find(([re]) => re.test(category))?.[1] ?? null;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function Panel({
  title,
  icon,
  href,
  linkLabel = "View All",
  children,
  className = "",
}: {
  title: string;
  icon?: React.ReactNode;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-2xl border border-white/[0.08] p-4 text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] sm:p-5 ${className}`}
      style={{ background: "linear-gradient(160deg, #18181b 0%, #111113 100%)" }}
    >
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold leading-tight text-white sm:text-[17px]">
          {icon}
          {title}
        </h2>
        {href && (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-white/70 transition hover:text-[#ff8a3d]"
          >
            {linkLabel}
            <ArrowRight className="h-3.5 w-3.5 text-brand-orange rtl:rotate-180" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-brand-border py-8 text-center text-sm font-medium text-brand-gray">
      {text}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

/** Counts up from where it is to `target` over ~1.8 s (eased), whenever target changes. */
function useCountUp(target: number | null, duration = 1800) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (target === null) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(begin + (target - begin) * eased);
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return shown;
}

function HeroStat({
  icon: Icon,
  value,
  format = (n) => n.toLocaleString("en-US"),
  label,
  sub,
}: {
  icon: LucideIcon;
  /** null shows "—". */
  value: number | null;
  format?: (n: number) => string;
  label: string;
  sub?: string;
}) {
  const shown = useCountUp(value);
  return (
    <div className="flex min-w-0 flex-col items-center px-3 text-center sm:items-start sm:px-4 sm:text-start">
      <Icon className="mb-2 h-7 w-7 text-brand-orange" strokeWidth={1.75} />
      <p className="text-xl font-extrabold leading-none text-white tabular-nums sm:text-2xl">{value === null ? "—" : format(shown)}</p>
      <p className="mt-1.5 text-xs font-medium leading-tight text-white/80">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-white/55">{sub}</p>}
    </div>
  );
}

function Hero({ data }: { data: HomeDashboardData["hero"] }) {
  const days = (n: number) => String(n).padStart(2, "0");
  return (
    // Full-bleed: negative margins cancel ProtectedRoute's content padding
    // (px-4 / sm:px-6 / lg:px-8, py-6) so the banner sits flush against the
    // top bar and the sidebar, as in the mockup.
    <section
      className="relative overflow-hidden rounded-2xl border border-white/[0.08] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]"
      style={{ background: "#120d0a" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={HERO_IMAGE}
        alt=""
        className="absolute inset-y-0 end-0 h-full w-full object-cover object-[70%_30%] md:w-[70%]"
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, #120d0a 0%, #120d0a 30%, rgba(18,13,10,0.75) 50%, rgba(18,13,10,0.25) 75%, rgba(18,13,10,0.55) 100%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "linear-gradient(0deg, rgba(243,111,36,0.18), transparent 60%)" }}
      />

      <div className="relative flex flex-col gap-6 px-6 py-8 sm:px-8 lg:px-10 xl:flex-row xl:items-center xl:justify-between">
        <div className="max-w-xl shrink-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Welcome to First Fix</p>
          <h1 className="mt-2 font-display uppercase leading-[0.9] tracking-wide">
            <span className="block text-4xl text-white sm:text-5xl 2xl:text-6xl">HSE</span>
            <span className="block text-4xl text-brand-orange sm:text-5xl 2xl:text-6xl">Department</span>
          </h1>
          <p className="mt-3 text-sm font-medium text-white/90 sm:text-base">
            Safety is not optional. It is how we work.
          </p>
        </div>

        <div
          className="grid grid-cols-2 gap-y-5 rounded-2xl border p-5 sm:grid-cols-5 sm:divide-x sm:divide-white/15 rtl:sm:divide-x-reverse"
          style={{ background: "rgba(10,8,7,0.72)", borderColor: "rgba(255,255,255,0.12)" }}
        >
          <HeroStat
            icon={HardHat}
            value={data.totalSafeWorkHours}
            label="Total Safe Work Hours"
            sub={data.safeHoursAsOf ? `as of ${formatDate(data.safeHoursAsOf)}` : undefined}
          />
          <HeroStat
            icon={GraduationCap}
            value={data.totalTrainingHours}
            label="Total Training Hours"
          />
          <HeroStat icon={CalendarDays} value={data.daysSinceLti} format={days} label="Days Since Last LTI" />
          <HeroStat icon={ShieldCheck} value={data.daysSinceMtcRwc} format={days} label="Days Since Last MTC / RWC" />
          <div className="flex flex-col justify-center px-3 sm:px-4">
            <p className="text-xl font-extrabold uppercase leading-tight text-white">
              Zero Harm
              <span className="block text-sm font-bold tracking-wide">is possible</span>
            </p>
            <span className="mt-2 block h-0.5 w-10 rounded bg-brand-orange" />
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Left column
// ---------------------------------------------------------------------------

/** "LSR 01 - Work at Height" → ["LSR #01", "Work at Height"]. */
function incidentTitle(category: string, classification: string | null): string[] {
  const m = classification?.match(/^LSR\s*0*(\d+)\s*[-–:]\s*(.+)$/i);
  if (m) return [`LSR #${m[1].padStart(2, "0")}`, m[2].trim()];
  if (classification && classification !== category) return [category, classification];
  return [category || "Incident"];
}

function incidentSlides(items: HomeDashboardData["latestIncidents"]): SlideItem[] {
  return items.map((i) => ({
    id: i.id,
    title: incidentTitle(i.category, i.classification),
    description: i.description || undefined,
    meta: [
      { icon: HardHat, label: "Project", value: i.project || "—" },
      { icon: MapPin, label: "Location", value: i.location || "—" },
      { icon: CalendarDays, label: "Date", value: formatDate(i.date, true) },
    ],
    status: i.investigationCommenced ? "Investigation Commenced" : i.iirStatus ? `IIR Status: ${i.iirStatus}` : undefined,
    photo: i.photo,
    fallbackImage: incidentImage(i.category),
  }));
}

function LatestIncidents({ items }: { items: HomeDashboardData["latestIncidents"] }) {
  const [open, setOpen] = useState<number | null>(null);
  const slides = useMemo(() => incidentSlides(items), [items]);
  return (
    <Panel title="Latest Incidents" href="/incidents#ficc">
      {open !== null && <SlideModal kicker="FICC" items={slides} start={open} onClose={() => setOpen(null)} />}
      {items.length === 0 ? (
        <EmptyState text="No incidents recorded" />
      ) : (
        <ul className="divide-y divide-brand-border">
          {items.map((i, idx) => {
            const img = incidentImage(i.category);
            return (
              <li
                key={i.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpen(idx)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(idx)}
                className="-mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-white/[0.05]"
              >
                <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-grayLight ${i.photo ? "h-14 w-20" : "h-12 w-14"}`}>
                  {i.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.photo} alt="" className="h-full w-full object-cover" />
                  ) : img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-9 w-9 object-contain" />
                  ) : (
                    <TriangleAlert className="h-6 w-6 text-brand-orange" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-brand-black">{i.title}</p>
                  <p className="text-xs text-brand-grayDark">{formatDate(i.date, true)}</p>
                  {i.place && <p className="truncate text-xs text-brand-gray">{i.place}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Right column
// ---------------------------------------------------------------------------

function ProjectsSpotlight({ slides }: { slides: NewsPost[] }) {
  const canEdit = !!useAuth().user?.canEditContent;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const newsSlides = useMemo<SlideItem[]>(
    () => slides.map((p) => ({ id: p.id, title: [p.title], lines: p.lines, photo: p.image, position: p.position })),
    [slides]
  );

  useEffect(() => {
    if (paused || open !== null || slides.length <= 1) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [paused, open, slides.length]);

  if (slides.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-brand-border bg-brand-surface text-sm font-medium text-brand-gray">
        No HSE news yet
      </div>
    );
  }

  const slide = slides[Math.min(index, slides.length - 1)];
  const go = (n: number) => setIndex((n + slides.length) % slides.length);
  const roundBtn =
    "flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:scale-105";

  return (
    <section className="relative flex min-h-[20rem] flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] sm:min-h-[24rem] md:flex-row" style={{ background: "#0d0f14" }}>
      {open !== null && <SlideModal kicker="HSE News" items={newsSlides} start={open} onClose={() => setOpen(null)} />}
      {/* Text: its own column on the side, so the photo stays fully visible. */}
      <div className="relative z-10 order-2 flex flex-col border-t border-white/10 p-5 md:order-1 md:w-[36%] md:shrink-0 md:border-e md:border-t-0 md:p-7" style={{ background: "linear-gradient(180deg, #14171f 0%, #0d0f14 100%)" }}>
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-white">
            <span className="h-4 w-1 rounded bg-brand-orange" />
            HSE News
            {canEdit && (
              <Link href="/content-editor" className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold normal-case tracking-normal hover:bg-brand-orange">
                Edit
              </Link>
            )}
          </p>
          {slides.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                {index + 1} of {slides.length}
              </span>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play" : "Pause"}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>

        <div key={slide.id} className="flex flex-1 flex-col justify-center py-5">
          <h2
            onClick={() => setOpen(index)}
            className={`cursor-pointer font-extrabold leading-tight text-white hover:text-white/85 ${
              slide.title.length > 90 ? "text-lg sm:text-xl xl:text-2xl" : "text-xl sm:text-2xl xl:text-[30px] xl:leading-[1.15]"
            }`}
          >
            {slide.title}
          </h2>
          <span className="mt-4 h-1 w-12 rounded bg-brand-orange" />
          <div className="mt-4 space-y-1.5">
            {slide.lines.map((line, k) => (
              <p key={k} className="text-sm font-medium leading-snug text-white/85 sm:text-base xl:text-lg">
                {line}
              </p>
            ))}
          </div>
        </div>

        {slides.length > 1 && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {slides.map((s, k) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(k)}
                  aria-label={`Slide ${k + 1}`}
                  className={`h-1.5 rounded-full transition-all ${k === index ? "w-6 bg-brand-orange" : "w-1.5 bg-white/30 hover:bg-white/60"}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => go(index - 1)} aria-label="Previous" className={`${roundBtn} bg-white/10 hover:bg-white/20`}>
                <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
              </button>
              <button type="button" onClick={() => go(index + 1)} aria-label="Next" className={`${roundBtn} bg-white/10 hover:bg-white/20`}>
                <ChevronRight className="h-5 w-5 rtl:rotate-180" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Photo: the whole picture, no text or shade over it. */}
      <div className="relative order-1 min-h-[14rem] flex-1 cursor-zoom-in overflow-hidden md:order-2" onClick={() => setOpen(index)} title="Open">
        {/* the photo fills the whole frame; each slide's `position` keeps its people in view */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={slide.id} src={slide.image} alt={slide.title} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: slide.position ?? "center" }} />
      </div>
    </section>
  );
}

function GoodPractices({ posts }: { posts: GoodPracticePost[] }) {
  const canEdit = !!useAuth().user?.canEditContent;
  const [open, setOpen] = useState<number | null>(null);
  const gpSlides = useMemo<SlideItem[]>(
    () =>
      posts.map((g) => ({
        id: g.id,
        title: [g.title],
        description: g.details,
        meta: [
          ...(g.project ? [{ icon: HardHat, label: "Project", value: g.project }] : []),
          ...(g.date ? [{ icon: CalendarDays, label: "Date", value: formatDate(g.date) }] : []),
        ],
        photo: g.image,
        position: g.position,
      })),
    [posts]
  );
  return (
    <Panel title="Good Practices" href={canEdit ? "/content-editor" : undefined} linkLabel="Edit" icon={<span className="h-5 w-1 rounded bg-brand-orange" />}>
      {open !== null && <SlideModal kicker="Good Practice" items={gpSlides} start={open} onClose={() => setOpen(null)} />}
      <div className="grid gap-4 sm:grid-cols-3">
        {posts.map((g, idx) => (
          <button
            type="button"
            key={g.id}
            onClick={() => setOpen(idx)}
            className="group flex flex-col text-start overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] transition hover:-translate-y-0.5 hover:border-[#f36f24]/60"
          >
            <div className="h-48 overflow-hidden bg-brand-grayLight">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.image} alt={g.title} className="h-full w-full object-cover transition group-hover:scale-105" style={{ objectPosition: g.position ?? "center" }} />
            </div>
            <div className="flex flex-1 flex-col p-3">
              <p className="text-sm font-bold leading-snug text-brand-black">{g.title}</p>
              <p className="mt-1 line-clamp-3 text-xs leading-snug text-brand-grayDark">{g.details}</p>
              <p className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-brand-gray">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-orange" />
                <span className="truncate font-medium text-brand-grayDark">{g.project}</span>
                {g.date && (
                  <>
                    <span>|</span>
                    <span className="shrink-0">{formatDate(g.date)}</span>
                  </>
                )}
              </p>
            </div>
          </button>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Bottom row
// ---------------------------------------------------------------------------

function PerformanceTrends({ points }: { points: HomeDashboardData["trends"] }) {
  return (
    <Panel title="HSE Incident Frequency Rates" href="/weekly-kpi" linkLabel="View Details">
      {points.length === 0 ? (
        <EmptyState text="Trends appear once Weekly KPI data is recorded" />
      ) : (
        <>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 18, right: 16, bottom: 0, left: -12 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="month" tick={TICK} axisLine={{ stroke: "rgba(255,255,255,0.15)" }} tickLine={false} />
                <YAxis
                  tick={TICK_MUTED}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  domain={[0, (max: number) => Math.ceil(Math.max(max, TRIR_TARGET, LTIFR_TARGET) * 1.2 * 10) / 10]}
                />
                <Tooltip
                  formatter={(v, name) => [Number(v).toFixed(3), name === "trir" ? "TRIR" : "LTIFR"]}
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ color: "#fff" }}
                />
                <ReferenceLine y={TRIR_TARGET} stroke={ACCENT} strokeDasharray="5 4" strokeOpacity={0.6} />
                <ReferenceLine y={LTIFR_TARGET} stroke={LTIFR_COLOR} strokeDasharray="5 4" strokeOpacity={0.6} />
                <Line type="linear" dataKey="trir" stroke={ACCENT} strokeWidth={2.5} dot={{ r: 3.5, fill: ACCENT }} isAnimationActive={false}>
                  <LabelList dataKey="trir" position="top" fontSize={10} fill={LABEL_FILL} formatter={(v) => Number(v).toFixed(3)} />
                </Line>
                <Line type="linear" dataKey="ltifr" stroke={LTIFR_COLOR} strokeWidth={2.5} dot={{ r: 3.5, fill: LTIFR_COLOR }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-center text-xs tabular-nums">
              <thead>
                <tr className="text-[11px] text-brand-gray">
                  <th />
                  {points.map((p) => (
                    <th key={p.month} className="py-1 font-medium">
                      {p.month}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {[
                  { key: "trir" as const, label: "TRIR", color: ACCENT, target: TRIR_TARGET },
                  { key: "ltifr" as const, label: "LTIFR", color: LTIFR_COLOR, target: LTIFR_TARGET },
                ].map((s) => (
                  <tr key={s.key} className="border-t border-brand-border">
                    <th className="whitespace-nowrap py-1.5 pe-2 text-start font-semibold text-brand-grayDark">
                      <span className="me-1.5 inline-block h-0.5 w-4 align-middle" style={{ background: s.color }} />
                      {s.label}
                    </th>
                    {points.map((p) => (
                      <td key={p.month} className="py-1.5 text-brand-black">
                        {p[s.key].toFixed(3)}
                      </td>
                    ))}
                    <td className="whitespace-nowrap py-1.5 ps-2 text-[10px] text-brand-gray">Target {s.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] text-brand-gray">
            TRIR per 200,000 man-hours · LTIFR per 1,000,000 man-hours · from Weekly KPI records
          </p>
        </>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Weather by region (Open-Meteo, no API key) — one live reading per region,
// fetched in a single request. The region that holds the signed-in user's
// project is highlighted and listed first.
// ---------------------------------------------------------------------------

const WEATHER_REGIONS: { name: string; lat: number; lng: number }[] = [
  { name: "Riyadh", lat: 24.7136, lng: 46.6753 },
  { name: "Jeddah", lat: 21.5433, lng: 39.1728 },
  { name: "Makkah", lat: 21.3891, lng: 39.8579 },
  { name: "Madinah", lat: 24.4672, lng: 39.6111 },
  { name: "KAEC", lat: 22.4847, lng: 39.1534 },
  { name: "AMAALA (Red Sea)", lat: 25.5, lng: 36.9 },
];

function weatherDisplay(code: number, isDay: boolean): { Icon: LucideIcon; label: string } {
  if (code === 0) return isDay ? { Icon: Sun, label: "Sunny" } : { Icon: Moon, label: "Clear night" };
  if (code === 1 || code === 2)
    return { Icon: isDay ? CloudSun : CloudMoon, label: "Partly cloudy" };
  if (code === 3) return { Icon: Cloud, label: "Cloudy" };
  if (code === 45 || code === 48) return { Icon: CloudFog, label: "Fog" };
  if (code >= 51 && code <= 67) return { Icon: CloudRain, label: "Rain" };
  if (code >= 71 && code <= 77) return { Icon: CloudSnow, label: "Snow" };
  if (code >= 80 && code <= 82)
    return { Icon: isDay ? CloudSunRain : CloudMoonRain, label: "Rain showers" };
  if (code >= 95) return { Icon: CloudLightning, label: "Thunderstorm" };
  return { Icon: isDay ? Sun : Moon, label: "—" };
}

interface RegionWeather {
  name: string;
  temperatureC: number;
  feelsLikeC: number;
  code: number;
  isDay: boolean;
}

function nearestRegion(project: string): string | null {
  const loc = getProjectLocation(project);
  if (!loc) return null;
  let best: string | null = null;
  let bestD = Infinity;
  for (const r of WEATHER_REGIONS) {
    const d = (r.lat - loc.lat) ** 2 + (r.lng - loc.lng) ** 2;
    if (d < bestD) {
      bestD = d;
      best = r.name;
    }
  }
  return best;
}

function SiteWeather({ project }: { project: string }) {
  const [readings, setReadings] = useState<RegionWeather[] | null>(null);
  const [failed, setFailed] = useState(false);
  const home = useMemo(() => nearestRegion(project), [project]);

  useEffect(() => {
    let cancelled = false;
    const lat = WEATHER_REGIONS.map((r) => r.lat).join(",");
    const lng = WEATHER_REGIONS.map((r) => r.lng).join(",");
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      "&current=temperature_2m,apparent_temperature,weather_code,is_day&timezone=auto";

    const load = () =>
      fetch(url)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("weather request failed"))))
        .then((json) => {
          if (cancelled) return;
          // One location returns an object, several return an array.
          const list = Array.isArray(json) ? json : [json];
          const rows = WEATHER_REGIONS.map((r, i) => {
            const c = list[i]?.current;
            if (!c || typeof c.temperature_2m !== "number") return null;
            return {
              name: r.name,
              temperatureC: c.temperature_2m,
              feelsLikeC: c.apparent_temperature ?? c.temperature_2m,
              code: c.weather_code ?? 0,
              isDay: c.is_day === 1,
            };
          }).filter((r): r is RegionWeather => r !== null);
          if (rows.length === 0) throw new Error("no weather data");
          setReadings(rows);
          setFailed(false);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });

    load();
    // Refresh every 15 minutes so day/night and conditions stay current.
    const id = setInterval(load, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const ordered = useMemo(
    () =>
      readings
        ? [...readings].sort((a, b) => (a.name === home ? -1 : b.name === home ? 1 : 0))
        : null,
    [readings, home]
  );

  return (
    <Panel title="Weather by Region" icon={<CloudSun className="h-5 w-5 text-brand-orange" />}>
      {ordered ? (
        <ul className="divide-y divide-brand-border">
          {ordered.map((r) => {
            const { Icon, label } = weatherDisplay(r.code, r.isDay);
            const isHome = r.name === home;
            const hot = r.feelsLikeC >= 40;
            return (
              <li
                key={r.name}
                className={`flex items-center gap-3 py-2.5 ${isHome ? "-mx-2 rounded-xl px-2" : ""}`}
                style={isHome ? { background: "rgb(var(--brand-orange-light-rgb))" } : undefined}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: r.isDay ? "rgba(245,158,11,0.16)" : "#1e293b" }}
                >
                  <Icon
                    className="h-6 w-6"
                    strokeWidth={1.8}
                    style={{ color: r.isDay ? "#f59e0b" : "#e2e8f0" }}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-brand-black">
                    {r.name}
                    {isHome && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-orange px-1.5 py-0.5 text-[9px] font-bold uppercase text-brand-onAccent">
                        <MapPin className="h-2.5 w-2.5" />
                        {project}
                      </span>
                    )}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-brand-grayDark">
                    {label}
                    {hot && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-red-600" title="Heat stress risk">
                        · <Thermometer className="h-3 w-3" /> Heat risk
                      </span>
                    )}
                  </p>
                </div>
                <div className="shrink-0 text-end">
                  <p className="text-lg font-extrabold leading-none text-brand-black tabular-nums">
                    {Math.round(r.temperatureC)}°C
                  </p>
                  <p className="mt-0.5 text-[10px] text-brand-gray">feels {Math.round(r.feelsLikeC)}°</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : failed ? (
        <EmptyState text="Weather data unavailable right now" />
      ) : (
        <div className="flex items-center justify-center py-8">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-orange border-t-transparent" />
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Tips of the day (Training) — one tip per calendar day, same for everyone
// ---------------------------------------------------------------------------

const TRAINING_TIPS: { topic: string; tip: string; image: string }[] = [
  { topic: "PPE", tip: "Always wear your PPE correctly — a hard hat only protects when it's actually on your head.", image: "ppe" },
  { topic: "Near Miss Reporting", tip: "Report near misses even when nobody got hurt — they're the earliest warning of a real incident.", image: "near-miss" },
  { topic: "Tools & Equipment", tip: "Inspect your tools and equipment before every shift, not just at the start of the week.", image: "tools" },
  { topic: "Housekeeping", tip: "Keep walkways and exits clear — housekeeping is a safety control, not just tidiness.", image: "housekeeping" },
  { topic: "Permit to Work", tip: "Never bypass a permit-to-work step to save time — that's exactly when incidents happen.", image: "ptw" },
  { topic: "Confined Space", tip: "Test the atmosphere with a calibrated gas detector before entry — never assume the air is safe.", image: "confined-space" },
  { topic: "Heat Stress", tip: "Stay hydrated and take scheduled breaks in high heat — heat stress builds up before you feel it.", image: "heat-stress" },
  { topic: "LOTO", tip: "Lock out and tag out energy sources before maintenance — every time, no exceptions.", image: "loto" },
  { topic: "Lifting Operations", tip: "Keep clear of suspended loads and check rigging before every lift — never stand under the load.", image: "lifting" },
  { topic: "Working at Height", tip: "Use guarded platforms and clip your harness to an approved anchor point — a loose strap defeats the whole system.", image: "work-at-height" },
];

function TipsOfTheDay() {
  const [offset, setOffset] = useState(0);
  const dayOfYear = useMemo(
    () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000),
    []
  );
  const n = TRAINING_TIPS.length;
  const idx = (((dayOfYear + offset) % n) + n) % n;
  const tip = TRAINING_TIPS[idx];

  return (
    <Panel
      title="Tips of the day (Training)"
      icon={<Lightbulb className="h-5 w-5 text-brand-orange" />}
      href="/hse-passport/training"
      linkLabel="Training"
      className="h-full"
    >
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl" style={{ background: "rgb(var(--brand-orange-light-rgb))" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/brand/tips/${tip.image}.svg`} alt={tip.topic} className="aspect-[16/10] w-full object-cover" />
        <div className="flex flex-1 flex-col p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand-orange">
            <GraduationCap className="h-4 w-4" />
            {tip.topic}
          </p>
          <p className="mt-2 flex-1 text-base font-semibold leading-snug text-brand-black">&ldquo;{tip.tip}&rdquo;</p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setOffset((o) => o - 1)}
              aria-label="Previous tip"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-surface text-brand-grayDark shadow-sm transition hover:text-brand-orange"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <div className="flex items-center gap-1.5">
              {TRAINING_TIPS.map((t, k) => (
                <button
                  key={t.image}
                  type="button"
                  onClick={() => setOffset((o) => o + (k - idx))}
                  aria-label={`Tip ${k + 1}`}
                  className={`h-2 rounded-full transition-all ${k === idx ? "w-5 bg-brand-orange" : "w-2 bg-brand-orange/30"}`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOffset((o) => o + 1)}
              aria-label="Next tip"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-surface text-brand-grayDark shadow-sm transition hover:text-brand-orange"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// "Most ... by project" bar charts
// ---------------------------------------------------------------------------

function ByProjectBarChart({
  title,
  rows,
  unit,
  href,
  color,
  emptyText,
}: {
  title: string;
  rows: { label: string; count: number }[];
  unit: string;
  href: string;
  color: string;
  emptyText: string;
}) {
  return (
    <Panel title={title} href={href} className="h-full">
      <p className="-mt-2 mb-3 text-xs text-white/55">By Project</p>
      {rows.length === 0 ? (
        <EmptyState text={emptyText} />
      ) : (
        // Grows with the card, so the chart fills it (no empty space under it).
        <div className="min-h-[16rem] w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 18, right: 4, bottom: 0, left: -18 }} barCategoryGap="22%">
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="label"
                tick={TICK}
                axisLine={{ stroke: "rgba(255,255,255,0.15)" }}
                tickLine={false}
                interval={0}
                angle={-35}
                textAnchor="end"
                height={56}
                tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)}
              />
              <YAxis tick={TICK_MUTED} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.06)" }}
                formatter={(v) => [`${Number(v).toLocaleString("en-US")} ${unit}`, "Total"]}
                contentStyle={TOOLTIP_STYLE}
                labelStyle={{ color: "#fff" }}
              />
              <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} style={{ filter: `drop-shadow(0 0 6px ${color}66)` }}>
                <LabelList dataKey="count" position="top" fontSize={11} fontWeight={600} fill={LABEL_FILL} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Page layout
// ---------------------------------------------------------------------------

/** News + good practices from the database; the built-in ones only if it can't be reached. */
function useHomePosts(): { loading: boolean; news: NewsPost[]; good: GoodPracticePost[] } {
  const { posts, failed } = useDashboardPosts();
  return useMemo(() => {
    if (failed) return { loading: false, news: NEWS_POSTS, good: GOOD_PRACTICE_POSTS };
    const of = (kind: string) => (posts ?? []).filter((p) => p.kind === kind);
    return {
      loading: !posts,
      news: of("news").map((p) => ({
        id: p.id,
        image: p.image,
        title: p.title,
        position: p.position ?? undefined,
        lines: [
          ...p.details.split("\n").filter(Boolean),
          ...(p.project ? [`Project: ${p.project}`] : []),
          ...(p.post_date ? [formatDate(p.post_date)] : []),
        ],
      })),
      good: of("good_practice").map((p) => ({
        id: p.id,
        image: p.image,
        title: p.title,
        details: p.details,
        project: p.project,
        date: p.post_date,
        position: p.position ?? undefined,
      })),
    };
  }, [posts, failed]);
}

export default function HomeDashboard({ data, project }: { data: HomeDashboardData; project: string }) {
  const homePosts = useHomePosts();
  // The banner renders straight away (its figures fill in as data arrives);
  // only the sections below wait behind the spinner.
  if (data.isLoading || homePosts.loading) {
    return (
      <div className="space-y-6">
        <PageTitle section="Dashboard" title="HSE Department Overview" className="!mb-0" />
        <Hero data={data.hero} />
        <div className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-orange border-t-transparent" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle section="Dashboard" title="HSE Department Overview" className="!mb-0" />
      <Hero data={data.hero} />

      {/* Left: HSE News + Good Practices, then the two by-project charts.
          Right: Site Weather + Latest Incidents, then Tips of the day level
          with the charts. */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* HSE News wider, the weather narrower beside it. */}
        <div className="flex min-w-0 lg:col-span-9">
          <ProjectsSpotlight slides={homePosts.news} />
        </div>
        <div className="flex min-w-0 lg:col-span-3 [&>section]:flex-1">
          <SiteWeather project={project} />
        </div>
        <div className="min-w-0 lg:col-span-8">
          <GoodPractices posts={homePosts.good} />
        </div>
        <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
          <LatestIncidents items={data.latestIncidents} />
        </div>

        <div className="grid min-w-0 gap-6 sm:grid-cols-2 lg:col-span-8 [&>section]:h-full">
          <ByProjectBarChart
            title="Most HSE Observation"
            rows={data.observationsByProject}
            unit="observations"
            href="/observations"
            color={ACCENT}
            emptyText="No observations recorded yet"
          />
          <ByProjectBarChart
            title="Most LSR Violations"
            rows={data.lsrByProject}
            unit="LSR violations"
            href="/incidents#ficc"
            color={LSR_COLOR}
            emptyText="No LSR violations recorded"
          />
        </div>
        <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
          <TipsOfTheDay />
        </div>
      </div>

      <PerformanceTrends points={data.trends} />
    </div>
  );
}
