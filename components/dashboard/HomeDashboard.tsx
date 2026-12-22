"use client";

/**
 * Dashboard page layout — built to the approved "First Fix HSE Department"
 * mockup: hero banner with headline stats, HSE News + weather, Good Practices
 * + Latest Incidents, and Tips of the day.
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
  X,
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
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Leaf,
  Layers,
  Flag,
  Globe2,
  GraduationCap,
  HardHat,
  Target,
  Users,
  User,
  CircleCheck,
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
import type { HomeDashboardData } from "@/lib/useHomeDashboard";
import { getProjectLocation } from "@/lib/projectLocations";
import PageTitle from "@/components/PageTitle";
import { GOOD_PRACTICE_POSTS, NEWS_POSTS, type GoodPracticePost, type NewsPost } from "@/lib/dashboardContent";
import { useDashboardPosts } from "@/lib/dashboardPosts";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabaseClient";
import { compressImage } from "@/lib/compressImage";
import SlideModal, { type SlideItem } from "@/components/dashboard/SlideModal";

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
      {open !== null && <SlideModal photoLeft kicker="HSE News" items={newsSlides} start={open} onClose={() => setOpen(null)} />}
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
  // 6 per page (two rows of three); the arrows page through the rest.
  const PER = 6;
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(posts.length / PER));
  const cur = Math.min(page, pages - 1);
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
      {open !== null && <SlideModal photoLeft kicker="Good Practice" items={gpSlides} start={open} onClose={() => setOpen(null)} />}
      <div className="grid gap-4 sm:grid-cols-3">
        {posts.slice(cur * PER, cur * PER + PER).map((g, i) => (
          <button
            type="button"
            key={g.id}
            onClick={() => setOpen(cur * PER + i)}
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
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {Array.from({ length: pages }, (_, k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPage(k)}
                aria-label={`Page ${k + 1}`}
                className={`h-1.5 rounded-full transition-all ${k === cur ? "w-6 bg-brand-orange" : "w-1.5 bg-white/30 hover:bg-white/60"}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(Math.max(0, cur - 1))} disabled={cur === 0} aria-label="Previous" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30">
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button type="button" onClick={() => setPage(Math.min(pages - 1, cur + 1))} disabled={cur >= pages - 1} aria-label="Next" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30">
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>
          </div>
        </div>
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
// Tips of the day (Training) — one tip per calendar day, same for everyone.
// Photos are real good-practice observations from our own sites.
// ---------------------------------------------------------------------------

const TRAINING_TIPS: { topic: string; title: string; tip: string; checks: string[]; image: string }[] = [
  {
    topic: "PPE",
    title: "Task-specific PPE",
    tip: "Match your PPE to the task, not just the site. Grinding and cutting need a face shield over safety glasses, a leather apron and cut-resistant gloves.",
    checks: ["Face shield + glasses for grinding and cutting", "Helmet chin strap fastened when working at height", "Damaged PPE replaced before work starts"],
    image: "ppe",
  },
  {
    topic: "Working at Height",
    title: "Green tag first",
    tip: "Only use a scaffold tower with a valid green tag, locked castors and full guardrails with toe boards on the working platform.",
    checks: ["Inspected and tagged within the last 7 days", "Castors locked and outriggers set", "Climb inside the frame — never on the outside"],
    image: "work-at-height",
  },
  {
    topic: "Lifting Operations",
    title: "Every lift is planned",
    tip: "Work to an approved lift plan: barricade the lift zone, control the load with tag lines and never stand under a suspended load.",
    checks: ["Operator and rigger certificates valid", "Rigging inspected and colour-coded", "Lift zone barricaded, banksman in control"],
    image: "lifting",
  },
  {
    topic: "Housekeeping",
    title: "Clean as you go",
    tip: "Clear offcuts, rebar and debris at the end of every task — most slips, trips and puncture injuries start with poor housekeeping.",
    checks: ["Walkways and exits kept clear", "Protruding rebar capped", "Waste segregated in labelled bins"],
    image: "housekeeping",
  },
  {
    topic: "Permit to Work",
    title: "No permit, no work",
    tip: "Read the permit at the work location before you start: confirm the scope, hazards and controls, and that it is signed by the issuer.",
    checks: ["Permit displayed at the work area", "Toolbox talk recorded with the crew", "Permit closed out when the work ends"],
    image: "ptw",
  },
  {
    topic: "Confined Space",
    title: "Test before you enter",
    tip: "Test the atmosphere (O₂ 19.5–23.5%, LEL, H₂S, CO) before entry and keep ventilating. A trained attendant stays at the entrance at all times.",
    checks: ["Gas test recorded on the permit", "Tripod and rescue plan in place", "Entrants and attendant certified"],
    image: "confined-space",
  },
  {
    topic: "Heat Stress",
    title: "Drink before you're thirsty",
    tip: "In hot weather drink a cup of cool water every 15–20 minutes, rest in the shade and respect the midday outdoor work ban (12:00–15:00, 15 June – 15 September).",
    checks: ["Cool drinking water at every work area", "Shaded rest areas available", "Watch your team for signs of heat illness"],
    image: "heat-stress",
  },
  {
    topic: "LOTO",
    title: "Isolate, lock, try",
    tip: "Before maintenance isolate every energy source, apply your own lock and tag, then try to start the equipment to prove it is dead.",
    checks: ["One person, one lock, one key", "Stored energy released", "Isolation points listed on the permit"],
    image: "loto",
  },
  {
    topic: "Tools & Equipment",
    title: "Inspect before use",
    tip: "Check power tools before every shift: guards fitted, cables and plugs undamaged and the monthly inspection colour code current.",
    checks: ["Guard fitted on every grinder", "No taped or damaged cables", "Correct disc for the tool's speed"],
    image: "tools",
  },
  {
    topic: "Near Miss Reporting",
    title: "A near miss is a free lesson",
    tip: "Report every near miss the same day, so its cause is fixed before it turns into an injury.",
    checks: ["Make the area safe first", "Report it to your supervisor or in the app", "Share the lesson at the next toolbox talk"],
    image: "near-miss",
  },
];

type Tip = { id?: string; topic: string; title: string; tip: string; checks: string[]; image: string };
const BUILT_IN_TIPS: Tip[] = TRAINING_TIPS.map((t) => ({ ...t, image: `/brand/tips/${t.image}.jpg` }));

function TipsOfTheDay() {
  const { user } = useAuth();
  const [tips, setTips] = useState<Tip[]>(BUILT_IN_TIPS);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState<Tip | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [offset, setOffset] = useState(0);

  async function load() {
    const [t, e] = await Promise.all([
      supabase.from("training_tips").select("id,topic,title,tip,checks,image").order("sort_order").order("updated_at"),
      supabase.rpc("is_tips_editor"),
    ]);
    if (t.data?.length) setTips(t.data as Tip[]);
    setCanEdit(e.data === true);
  }
  useEffect(() => {
    if (user?.id) void load();
  }, [user?.id]);

  const dayOfYear = useMemo(
    () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000),
    []
  );
  const n = tips.length;
  const idx = (((dayOfYear + offset) % n) + n) % n;
  const tip = tips[idx];

  async function upload(file: File) {
    setErr("");
    try {
      const blob = await (await fetch(await compressImage(file, 1600, 0.82))).blob();
      const path = `tips/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from("dashboard-media").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw new Error(error.message);
      const url = supabase.storage.from("dashboard-media").getPublicUrl(path).data.publicUrl;
      setEditing((x) => (x ? { ...x, image: url } : x));
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function save() {
    if (!editing) return;
    setSaving(true);
    setErr("");
    const row = {
      topic: editing.topic.trim(),
      title: editing.title.trim(),
      tip: editing.tip.trim(),
      checks: editing.checks.map((c) => c.trim()).filter(Boolean),
      image: editing.image,
      updated_at: new Date().toISOString(),
    };
    const { error } = editing.id
      ? await supabase.from("training_tips").update(row).eq("id", editing.id)
      : await supabase.from("training_tips").insert({ ...row, sort_order: tips.length });
    setSaving(false);
    if (error) return setErr(error.message);
    setEditing(null);
    await load();
  }
  async function remove() {
    if (!editing?.id || !confirm("Delete this tip?")) return;
    const { error } = await supabase.from("training_tips").delete().eq("id", editing.id);
    if (error) return setErr(error.message);
    setEditing(null);
    setOffset(0);
    setTips(BUILT_IN_TIPS);
    await load();
  }

  return (
    <Panel
      title="Tips of the day (Training)"
      icon={<Lightbulb className="h-5 w-5 text-brand-orange" />}
      href="/hse-passport/training"
      linkLabel="Training"
      className="relative h-full"
    >
      {canEdit && (
        <div className="absolute right-28 top-4 z-20 flex gap-2 sm:right-32 sm:top-5">
          <button type="button" onClick={() => { setErr(""); setEditing({ ...tip }); }} className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/80 transition hover:border-brand-orange hover:text-[#ff8a3d]">Edit this tip</button>
          <button type="button" onClick={() => { setErr(""); setEditing({ topic: "", title: "", tip: "", checks: ["", "", ""], image: "" }); }} className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/80 transition hover:border-brand-orange hover:text-[#ff8a3d]">+ New tip</button>
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg space-y-3 rounded-2xl border border-white/10 bg-[#18181b] p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-white">{editing.id ? "Edit tip" : "New tip"}</h3>
            <div className="flex items-center gap-3">
              <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {editing.image && <img src={editing.image} alt="" className="h-full w-full object-cover" />}
              </div>
              <label className="cursor-pointer rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-sm font-semibold text-white/85 hover:border-brand-orange">
                Change photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
              </label>
            </div>
            {(["topic", "title"] as const).map((k) => (
              <label key={k} className="block text-xs font-semibold capitalize text-white/60">
                {k}
                <input value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-brand-orange" />
              </label>
            ))}
            <label className="block text-xs font-semibold text-white/60">
              Description
              <textarea rows={3} value={editing.tip} onChange={(e) => setEditing({ ...editing, tip: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-brand-orange" />
            </label>
            <label className="block text-xs font-semibold text-white/60">
              Checks (one per line)
              <textarea rows={4} value={editing.checks.join("\n")} onChange={(e) => setEditing({ ...editing, checks: e.target.value.split("\n") })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-brand-orange" />
            </label>
            {err && <p className="text-xs text-red-400">{err}</p>}
            <div className="flex items-center justify-between gap-2">
              {editing.id ? <button type="button" onClick={remove} className="rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10">Delete</button> : <span />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-lg px-4 py-2 text-sm text-white/70 hover:bg-white/10">Cancel</button>
                <button type="button" onClick={save} disabled={saving || !editing.title.trim() || !editing.image} className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div key={tip.image} className="grid flex-1 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative min-h-[220px] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={tip.image} alt={tip.topic} className="absolute inset-0 h-full w-full object-cover [animation:tipIn_.6s_ease-out]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-brand-orange px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-white shadow-lg">
            <GraduationCap className="h-3.5 w-3.5" />
            {tip.topic}
          </span>
          <p className="absolute bottom-3 left-4 right-4 text-[11px] font-medium text-white/75">Good practice photographed on our sites</p>
        </div>
        <div className="flex flex-col p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
            Tip {idx + 1} of {n}
          </p>
          <h3 className="mt-1 text-xl font-extrabold leading-tight text-white sm:text-2xl">{tip.title}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-white/80">{tip.tip}</p>
          <ul className="mt-4 grid gap-2">
            {tip.checks.map((c) => (
              <li key={c} className="flex items-start gap-2.5 text-sm text-white/85">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-orange" />
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-auto flex items-center justify-between gap-3 pt-5">
            <button
              type="button"
              onClick={() => setOffset((o) => o - 1)}
              aria-label="Previous tip"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/80 transition hover:border-brand-orange hover:text-brand-orange"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <div className="flex items-center gap-1.5">
              {tips.map((t, k) => (
                <button
                  key={t.id ?? t.image}
                  type="button"
                  onClick={() => setOffset((o) => o + (k - idx))}
                  aria-label={`Tip ${k + 1}`}
                  className={`h-2 rounded-full transition-all ${k === idx ? "w-6 bg-brand-orange" : "w-2 bg-white/20 hover:bg-white/40"}`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOffset((o) => o + 1)}
              aria-label="Next tip"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/80 transition hover:border-brand-orange hover:text-brand-orange"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
      <style jsx global>{`
        @keyframes tipIn {
          from { opacity: 0; transform: scale(1.04); }
          to { opacity: 1; transform: none; }
        }
      `}</style>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// HSE leadership — photo, role and a short line about each person
// ---------------------------------------------------------------------------

const LEADERSHIP: { id: string; name: string; title: string; focus: string; about: string }[] = [
  { id: "rabih", name: "Rabih El Chaar", title: "HSE Director", focus: "Strategy & Leadership", about: "HSE Director with 16 years of leadership experience driving organizational transformation, strengthening risk governance. Renowned for turning HSE strategy into measurable business impact, influencing leadership at every level, and building resilient organizations where safety is not merely managed, but led, owned, and relentlessly advanced." },
  { id: "soheb", name: "Soheb Fessl Alhassan", title: "HSE Regional Manager", focus: "Performance", about: "Leads HSE strategy, governance, and risk management across multiple projects, driving regulatory compliance, operational excellence." },
  { id: "rasha", name: "Rasha Issam Al Souki", title: "HSE Coordinator", focus: "Documentation", about: "Leads Organizational coordination, supports HSE team effectiveness, and oversees the consolidation of performance reports." },
  { id: "moataz", name: "Moataz Ahmed Elsherbiny", title: "HSE Data Analysis Manager", focus: "Data & Digital", about: "Leads HSE data governance, and performance analytics, providing insights to strengthen management oversight, and decision-making." },
  { id: "arshad", name: "Arshad Hussain Pathan", title: "HSE Training Manager", focus: "Training", about: "Leads HSE training strategy, competency development and workforce capability enhancement." },
  { id: "robert", name: "Robert Jayson Maglonzo", title: "HSE Coordinator / Team Leader", focus: "Coordination", about: "Leads HSE team operational alignment, performance reporting, and implementation of HSE requirements across projects." },
  { id: "khalid", name: "Khalid Turki M Alharthi", title: "HSE Compliance and Security Manager", focus: "Compliance", about: "Leads HSE compliance enforcement and escalation, procedural adherence, and organizational accountability." },
];

type Leader = (typeof LEADERSHIP)[number];

function Leadership() {
  const { user } = useAuth();
  const [people, setPeople] = useState<Leader[]>(LEADERSHIP);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState<Leader | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!user?.id) return;
    let live = true;
    (async () => {
      const [m, e] = await Promise.all([
        supabase.from("leadership_members").select("id,name,title,focus,about"),
        supabase.from("leadership_editors").select("user_id").eq("user_id", user.id).maybeSingle(),
      ]);
      if (!live) return;
      if (m.data?.length) setPeople(LEADERSHIP.map((d) => (m.data as Leader[]).find((r) => r.id === d.id) ?? d));
      setCanEdit(!!e.data);
    })();
    return () => {
      live = false;
    };
  }, [user?.id]);
  async function save() {
    if (!editing) return;
    setSaving(true);
    setErr("");
    const { id, ...fields } = editing;
    const { error } = await supabase.from("leadership_members").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    setSaving(false);
    if (error) return setErr(error.message);
    setPeople((ps) => ps.map((x) => (x.id === id ? editing : x)));
    setEditing(null);
  }
  const by = (id: string) => people.find((p) => p.id === id)!;
  // Poster style: a banner with everyone, then one card per person (click for the full description).
  const [selected, setSelected] = useState<Leader | null>(null);
  const cardOrder = ["rabih", "soheb", "moataz", "arshad", "robert", "rasha", "khalid"];
  const bannerOrder: { id: string; h: string; z: number }[] = [
    { id: "arshad", h: "78%", z: 1 },
    { id: "khalid", h: "80%", z: 2 },
    { id: "rasha", h: "86%", z: 3 },
    { id: "rabih", h: "100%", z: 5 },
    { id: "soheb", h: "86%", z: 3 },
    { id: "robert", h: "80%", z: 2 },
    { id: "moataz", h: "78%", z: 1 },
  ];
  const shortName: Record<string, string> = { rabih: "Rabih El Chaar", soheb: "Soheb Alhassan", moataz: "Moataz Elsherbiny", arshad: "Arshad Hussain Pathan", robert: "Robert Maglonzo", rasha: "Rasha Al Souki", khalid: "Khalid Alharthi" };
  const photo = (id: string, alt: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/brand/leaders/${id}.png`} alt={alt} className="absolute inset-0 h-full w-full object-cover object-top" />
  );
  const frame = "border border-brand-orange/60 shadow-[0_0_22px_-6px_rgba(243,111,36,0.55)]";
  return (
    <Panel title="HSE Leadership" icon={<HardHat className="h-5 w-5 text-brand-orange" />} className="relative h-full">
      {canEdit && (
        <details className="absolute right-4 top-4 z-30 text-xs sm:right-5 sm:top-5">
          <summary className="cursor-pointer list-none rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-semibold text-white/80 transition hover:border-brand-orange hover:text-[#ff8a3d]">Edit</summary>
          <div className="mt-2 w-56 rounded-xl border border-white/10 bg-[#18181b] p-1 shadow-xl">
            {people.map((p) => (
              <button key={p.id} onClick={(ev) => { ev.currentTarget.closest("details")?.removeAttribute("open"); setErr(""); setEditing(p); }} className="block w-full rounded-lg px-3 py-1.5 text-left text-white/80 transition hover:bg-white/10">
                {p.name}
              </button>
            ))}
          </div>
        </details>
      )}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={() => setSelected(null)}>
          <div className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-brand-orange/50 sm:flex-row" style={{ background: "linear-gradient(135deg, #1d1d22, #101012)" }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close" className="absolute right-3 top-3 z-10 rounded-full bg-black/50 p-1.5 text-white/80 hover:bg-black/70"><X className="h-4 w-4" /></button>
            <div className="relative h-64 shrink-0 sm:h-auto sm:w-[40%]" style={{ background: "linear-gradient(180deg, #f0d3a6 0%, #c98a4a 100%)" }}>{photo(selected.id, selected.name)}</div>
            <div className="flex flex-1 flex-col justify-center p-6">
              <span className="w-max rounded-md bg-gradient-to-r from-[#f36f24] to-[#ff8a3d] px-3 py-1 text-sm font-extrabold text-white">{selected.title}</span>
              <h3 className="mt-3 text-2xl font-extrabold leading-tight text-white">{selected.name}</h3>
              <p className="mt-3 text-[14px] leading-relaxed text-white/80">{selected.about}</p>
            </div>
          </div>
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-white/10 bg-[#18181b] p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-white">Edit {editing.name}</h3>
            {(["name", "title", "focus"] as const).map((k) => (
              <label key={k} className="block text-xs font-semibold capitalize text-white/60">
                {k}
                <input value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-brand-orange" />
              </label>
            ))}
            <label className="block text-xs font-semibold text-white/60">
              About
              <textarea rows={4} value={editing.about} onChange={(e) => setEditing({ ...editing, about: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-brand-orange" />
            </label>
            {err && <p className="text-xs text-red-400">{err}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="rounded-lg px-4 py-2 text-sm text-white/70 hover:bg-white/10">Cancel</button>
              <button onClick={save} disabled={saving || !editing.name.trim()} className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
      <div
        className="relative overflow-hidden rounded-xl border border-white/[0.06] px-3 pb-5 pt-6 sm:px-5"
        style={{ background: "radial-gradient(55% 45% at 40% 0%, rgba(243,111,36,0.18), transparent 70%), linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.3))" }}
      >
        {/* Banner: the whole team */}
        <div className="relative overflow-hidden rounded-2xl border border-white/10" style={{ background: "linear-gradient(180deg, #b9d6ee 0%, #e9d6b8 52%, #c9894a 100%)" }}>
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-25" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice">
            <g stroke="#6b5a45" strokeWidth="3" fill="none">
              <path d="M70 400V70h90M70 70l90 60M160 70v330M110 70v330M70 150h90M70 230h90M70 310h90" />
              <path d="M650 400V40h110M650 40l110 80M760 40v360M705 40v360M650 140h110M650 240h110M650 340h110" />
            </g>
          </svg>
          <div className="relative flex h-[300px] items-end justify-center px-2 sm:h-[400px] lg:h-[470px]">
            {bannerOrder.map(({ id, h, z }, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={`/brand/leaders/${id}.png`} alt={by(id).name} className={`w-auto max-w-[24%] object-contain object-bottom ${i === 0 ? "" : "-ml-[3%]"}`} style={{ height: h, zIndex: z }} />
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-[46%] bg-gradient-to-t from-[#0f0f11] via-[#0f0f11]/60 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 z-[8] sm:bottom-5 sm:left-7">
            <h3 className="text-4xl font-black leading-none text-white sm:text-6xl">Hello<span className="text-brand-orange">.</span></h3>
            <p className="mt-2 max-w-[560px] text-sm font-bold leading-snug text-white sm:text-xl">We are First Fix, a team of HSE professionals ready to protect people on every site.</p>
          </div>
        </div>

        {/* Meet the Team */}
        <div className="mt-6 flex items-center gap-3">
          <span className="h-9 w-1 rounded bg-brand-orange" />
          <h3 className="text-2xl font-extrabold text-white sm:text-3xl">Meet the Team</h3>
          <span className="ml-auto hidden text-xs text-white/50 sm:block">Click a card to read about each person</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {cardOrder.map((id) => {
            const p = by(id);
            return (
              <button key={id} type="button" onClick={() => setSelected(p)} className="group flex flex-col overflow-hidden rounded-2xl border border-white/15 text-left transition duration-300 hover:-translate-y-1 hover:border-brand-orange/70" style={{ background: "linear-gradient(180deg, #202025 0%, #111113 100%)" }}>
                <div className="flex min-h-[7.5rem] flex-col px-3 pb-3 pt-4">
                  <h4 className="text-[15px] font-extrabold leading-tight text-white">{shortName[id] ?? p.name}</h4>
                  <p className="mt-2 text-[12.5px] leading-snug text-white/80">{p.title}</p>
                  <span className="mt-auto block h-[3px] w-7 rounded bg-brand-orange" />
                </div>
                <div className="relative mx-2 mb-2 overflow-hidden rounded-xl" style={{ background: "linear-gradient(180deg, #f0d3a6 0%, #c98a4a 100%)" }}>
                  {photo(id, p.name)}
                  <div className="pb-[125%]" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Key functions */}
        <div className="mt-6 rounded-2xl border border-brand-orange/50 p-4 shadow-[0_0_22px_-8px_rgba(243,111,36,0.5)]" style={{ background: "linear-gradient(180deg, #1d1d22, #111113)" }}>
          <h4 className="text-lg font-extrabold leading-tight text-[#ff8a3d]">HSE Department Key Functions</h4>
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {([
              [ShieldCheck, "HSE Compliance & Governance"],
              [HardHat, "Risk Management & Site Safety"],
              [BarChart3, "HSE Data & KPI Reporting"],
              [Layers, "Training & Competency Development"],
              [ClipboardList, "Inspections, Audits & H&S Checklists"],
              [Users, "Security & Access Control"],
            ] as [LucideIcon, string][]).map(([I, t]) => (
              <li key={t} className="flex items-center gap-3 border-b border-white/10 py-3 text-[13px] leading-tight text-white/85"><I className="h-6 w-6 shrink-0 text-brand-orange" />{t}</li>
            ))}
          </ul>
        </div>
        {/* Objective */}
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 lg:flex-row lg:items-center lg:gap-6">
          <div className="flex items-center gap-3 lg:w-[46%]">
            <Target className="h-11 w-11 shrink-0 text-brand-orange" />
            <h4 className="shrink-0 whitespace-nowrap text-xl font-extrabold text-white">Our Objective</h4>
            <p className="border-l border-white/15 pl-4 text-[13.5px] leading-snug text-white/80">To provide a safe, healthy, and compliant working environment and drive a strong HSE culture across all First Fix projects.</p>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/20 p-2 sm:grid-cols-5">
            {([
              [HardHat, "Safe Workplaces"],
              [Leaf, "People Wellbeing"],
              [BarChart3, "HSE Performance"],
              [Users, "Compliance"],
              [ShieldCheck, "Business Continuity"],
            ] as [LucideIcon, string][]).map(([I, t]) => (
              <div key={t} className="flex flex-col items-center gap-1 px-1 py-2 text-center">
                <I className="h-6 w-6 text-brand-orange" />
                <span className="text-[11.5px] font-bold leading-tight text-white/90">{t}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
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

      {/* HSE News + weather, Good Practices + Latest Incidents, Tips of the day, then the HSE leadership. */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* HSE News wider, the weather narrower beside it. */}
        <div className="flex min-w-0 lg:col-span-9">
          <ProjectsSpotlight slides={homePosts.news} />
        </div>
        <div className="flex min-w-0 lg:col-span-3 [&>section]:flex-1">
          <SiteWeather project={project} />
        </div>
        {/* Incidents list is exactly as tall as Good Practices (scrolls inside if longer). */}
        <div className="min-w-0 lg:col-span-8">
          <GoodPractices posts={homePosts.good} />
        </div>
        <div className="relative min-w-0 lg:col-span-4">
          <div className="lg:absolute lg:inset-0 [&>section]:h-full lg:[&>section]:overflow-y-auto">
            <LatestIncidents items={data.latestIncidents} />
          </div>
        </div>

        <div className="flex min-w-0 lg:col-span-12 [&>section]:flex-1">
          <TipsOfTheDay />
        </div>

        <div className="flex min-w-0 lg:col-span-12 [&>section]:flex-1">
          <Leadership />
        </div>
      </div>
    </div>
  );
}
