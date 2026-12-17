"use client";

/**
 * Live "Project City" screen for the office TV (app/live). The city fills the
 * left, today's numbers and a rotating project spotlight sit on the right,
 * and a ticker runs along the bottom. A new injury takes over the screen for
 * a few seconds ("breaking"); every other new report pops up above its
 * building. No personal names are shown: the screen faces the corridor.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { montserrat } from "@/lib/fonts";
import CityScene, { type Bubble } from "@/components/live/CityScene";
import SiteScene from "@/components/live/SiteScene";
import { REGIONAL_TEAM } from "@/lib/orgChart";
import { useLiveCity, type LiveEvent, type LiveProject } from "@/lib/useLiveCity";


const SPOT_MS = 12_000;
const BREAKING_MS = 12_000;
const BUBBLE_MS = 9_000;
const LIVE_MS = 30_000;
const TONE: Record<LiveEvent["tone"], string> = { good: "#22c55e", info: "#38bdf8", warn: "#f59e0b", alert: "#ef4444" };

function ksaNow(now: Date) {
  return new Date(now.getTime() + 3 * 3_600_000);
}
function timeAgo(iso: string, now: Date) {
  const m = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
function ksaTime(iso: string) {
  const d = ksaNow(new Date(iso));
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export default function LiveScreen() {
  const city = useLiveCity();
  const [now, setNow] = useState(() => new Date());
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [breaking, setBreaking] = useState<LiveEvent[]>([]);
  /** Projects that uploaded something just now — their building lights up for a while. */
  const [liveNow, setLiveNow] = useState<string[]>([]);
  const [spot, setSpot] = useState(0);
  const [pinned, setPinned] = useState<string | null>(null);
  const [fs, setFs] = useState(false);
  const replay = useRef(0);

  // ---- Mouse-wheel zoom on the city; zooming into a building goes inside its office.
  const MAX_K = 4;
  const ENTER_K = 2;
  const mainRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0, smooth: false });
  const [office, setOffice] = useState<string | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const officeRef = useRef(office);
  officeRef.current = office;
  const busy = useRef(0);
  const lastTouch = useRef(Date.now());

  const enter = useCallback((project: string, rect: DOMRect) => {
    const box = mainRef.current?.getBoundingClientRect();
    if (!box || officeRef.current || Date.now() < busy.current) return;
    busy.current = Date.now() + 1200;
    const z = zoomRef.current;
    // The building's centre in unzoomed city coordinates, then zoom so it lands in the middle.
    const px = (rect.left + rect.width / 2 - box.left - z.x) / z.k;
    const py = (rect.top + rect.height / 2 - box.top - z.y) / z.k;
    setZoom({ k: MAX_K * 1.6, x: box.width / 2 - px * MAX_K * 1.6, y: box.height / 2 - py * MAX_K * 1.6, smooth: true });
    setPinned(project);
    setTimeout(() => setOffice(project), 750);
  }, []);
  const leave = useCallback(() => {
    busy.current = Date.now() + 900;
    setOffice(null);
    setZoom({ k: 1, x: 0, y: 0, smooth: true });
  }, []);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); // also stops the browser's own Ctrl+wheel page zoom
      lastTouch.current = Date.now();
      if (Date.now() < busy.current) return;
      const zin = e.deltaY < 0;
      if (officeRef.current) {
        if (!zin) leave();
        return;
      }
      const z = zoomRef.current;
      const box = el.getBoundingClientRect();
      if (zin && z.k >= ENTER_K) {
        const hit = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest("[data-project]");
        const name = hit?.getAttribute("data-project");
        if (hit && name) return enter(name, hit.getBoundingClientRect());
      }
      const k = Math.min(MAX_K, Math.max(1, z.k * (zin ? 1.18 : 1 / 1.18)));
      const mx = e.clientX - box.left;
      const my = e.clientY - box.top;
      // Keep the point under the cursor still while zooming.
      const x = k === 1 ? 0 : mx - ((mx - z.x) * k) / z.k;
      const y = k === 1 ? 0 : my - ((my - z.y) * k) / z.k;
      setZoom({ k, x, y, smooth: false });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.loading]);

  // Esc leaves the office; a minute without the mouse, the TV goes back to the whole city.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && officeRef.current && leave();
    const touch = () => (lastTouch.current = Date.now());
    const t = setInterval(() => {
      const z = zoomRef.current;
      if ((officeRef.current || z.k !== 1) && Date.now() - lastTouch.current > 60_000) leave();
    }, 5000);
    window.addEventListener("keydown", key);
    window.addEventListener("mousemove", touch);
    window.addEventListener("mousedown", touch);
    return () => {
      clearInterval(t);
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousemove", touch);
      window.removeEventListener("mousedown", touch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clock; reload every 6 hours so a TV left on for weeks stays fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    const r = setTimeout(() => window.location.reload(), 6 * 3_600_000);
    return () => {
      clearInterval(t);
      clearTimeout(r);
    };
  }, []);

  // Keep the screen awake where the browser allows it.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const ask = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* not supported */
      }
    };
    ask();
    const vis = () => document.visibilityState === "visible" && ask();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      lock?.release().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    const on = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  // New events: injuries interrupt the screen, everything else pops up on its building.
  useEffect(() => {
    if (!city.fresh.length) return;
    const pops = city.fresh.map((e) => ({ key: e.id + Date.now(), event: e }));
    setBubbles((b) => [...b, ...pops].slice(-12));
    const alerts = city.fresh.filter((e) => e.tone === "alert");
    if (alerts.length) setBreaking((b) => [...b, ...alerts]);
    setPinned(city.fresh[0].project);
    const names = [...new Set(city.fresh.map((e) => e.project))];
    setLiveNow((l) => [...new Set([...l, ...names])]);
    setTimeout(() => setLiveNow((l) => l.filter((n) => !names.includes(n))), LIVE_MS);
    const t = setTimeout(() => setBubbles((b) => b.filter((x) => !pops.includes(x))), BUBBLE_MS + 500);
    return () => clearTimeout(t);
  }, [city.fresh]);

  useEffect(() => {
    if (!breaking.length) return;
    const t = setTimeout(() => setBreaking((b) => b.slice(1)), BREAKING_MS);
    return () => clearTimeout(t);
  }, [breaking]);

  // Spotlight: walk through the projects; a new event jumps to its project.
  const projects = city.projects;
  useEffect(() => {
    const t = setInterval(() => {
      setPinned(null);
      setSpot((s) => s + 1);
    }, SPOT_MS);
    return () => clearInterval(t);
  }, []);
  const spotlight: LiveProject | null = useMemo(() => {
    if (!projects.length) return null;
    return projects.find((p) => p.name === (office ?? pinned)) ?? projects[spot % projects.length];
  }, [projects, pinned, spot, office]);

  // When nothing new arrives for a while, replay one of today's events so the city never sits still.
  useEffect(() => {
    if (!spotlight) return;
    const recent = city.events.filter((e) => e.project === spotlight.name && e.tone !== "alert");
    if (!recent.length) return;
    const e = recent[replay.current++ % Math.min(3, recent.length)];
    const b = { key: "r" + e.id + Date.now(), event: e };
    setBubbles((x) => [...x, b].slice(-12));
    const t = setTimeout(() => setBubbles((x) => x.filter((y) => y !== b)), BUBBLE_MS + 500);
    return () => clearTimeout(t);
  }, [spotlight, city.events]);

  const k = ksaNow(now);
  const hour = k.getUTCHours();
  const night = hour >= 18 || hour < 6;
  const sky = night
    ? "radial-gradient(ellipse at 30% 0%, #1b2440 0%, #0a0e1a 55%, #05070d 100%)"
    : hour < 8 || hour >= 16
      ? "radial-gradient(ellipse at 30% 0%, #4a3550 0%, #1c1f33 55%, #0b0e18 100%)"
      : "radial-gradient(ellipse at 30% 0%, #1f4a6b 0%, #13233a 55%, #0a1020 100%)";

  // Inside a project's site the panel is about that project.
  const focus = office ? spotlight : null;
  const manpower = focus ? focus.manpower : city.manpower;
  const today = useMemo(() => {
    if (!focus) return city.today;
    const k = ksaNow(new Date());
    const start = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - 3 * 3_600_000;
    const mine = city.events.filter((e) => e.project === focus.name && new Date(e.at).getTime() >= start);
    const n = (kind: LiveEvent["kind"]) => mine.filter((e) => e.kind === kind).length;
    return { reports: n("checklist"), observations: n("observation"), good: n("good"), permits: n("permit"), lsr: n("lsr"), incidents: n("incident") };
  }, [focus, city.today, city.events]);
  const manager = focus ? HSE_MANAGER[focus.name] ?? null : null;
  const managerPhoto = manager ? photoOf(manager) : null;
  const ticker = useMemo(() => buildTicker(city.events, projects), [city.events, projects]);
  const top = breaking[0];

  return (
    <div
      className={`${montserrat.className} fixed inset-0 overflow-hidden text-white ${fs ? "cursor-none" : ""}`}
      style={{ background: sky }}
      // Any click on the screen takes it full screen.
      onClick={() => !fs && document.documentElement.requestFullscreen?.().catch(() => undefined)}
    >
      <style>{`
        @keyframes lv-drift { 0%,100% { transform: translate(0,0) } 50% { transform: translate(-14px, 8px) } }
        @keyframes lv-ticker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
        @keyframes lv-in { from { opacity: 0; transform: scale(1.06) } to { opacity: 1; transform: scale(1) } }
        @keyframes lv-stripes { from { background-position: 0 0 } to { background-position: 80px 0 } }
        @keyframes lv-dot { 0%,100% { opacity: 1 } 50% { opacity: .2 } }
      `}</style>
      {night && (
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(1px 1px at 10% 20%, #fff, transparent), radial-gradient(1px 1px at 30% 8%, #fff, transparent), radial-gradient(1.5px 1.5px at 55% 15%, #fff, transparent), radial-gradient(1px 1px at 80% 6%, #fff, transparent), radial-gradient(1px 1px at 68% 26%, #fff, transparent), radial-gradient(1px 1px at 18% 34%, #fff, transparent)" }} />
      )}

      {/* header */}
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[2vw] pt-[1.6vh]">
        <div className="flex items-center gap-[1vw]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-icon.png" alt="" className="h-[5vh] w-auto" />
          <div>
            <p className="text-[2.2vh] font-black tracking-[0.3em] text-white">FIRST FIX · LIVE HSE CITY</p>
            <p className="text-[1.5vh] text-white/60">Every report from every site, as it happens</p>
          </div>
          <span className="ms-[1vw] flex items-center gap-2 rounded-full bg-red-600/90 px-3 py-1 text-[1.5vh] font-extrabold tracking-widest">
            <span className="h-[1vh] w-[1vh] rounded-full bg-white" style={{ animation: "lv-dot 1.2s infinite" }} /> LIVE
          </span>
        </div>
        <div className="flex items-center gap-[1.2vw] text-end">
          {!fs && (
            <>
              <a href="/dashboard" onClick={(e) => e.stopPropagation()} className="rounded-lg border border-white/20 px-3 py-1.5 text-[1.4vh] text-white/70 hover:bg-white/10">
                ← Back
              </a>
              <button type="button" className="rounded-lg bg-[#f36f24] px-4 py-1.5 text-[1.5vh] font-bold text-white hover:brightness-110">
                ⛶ Full screen
              </button>
            </>
          )}
          <div>
            <p className="text-[4.2vh] font-black leading-none tabular-nums">
              {String(k.getUTCHours()).padStart(2, "0")}:{String(k.getUTCMinutes()).padStart(2, "0")}
              <span className="text-[2.4vh] text-white/50">:{String(k.getUTCSeconds()).padStart(2, "0")}</span>
            </p>
            <p className="text-[1.5vh] text-white/60">
              {k.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
            </p>
          </div>
        </div>
      </header>

      {/* city */}
      <main ref={mainRef} className="absolute bottom-[7vh] left-0 top-[9vh] w-[72%] overflow-hidden">
        {city.loading ? (
          <div className="flex h-full items-center justify-center text-[2vh] text-white/60">Building the city…</div>
        ) : (
          <div className="h-full w-full" style={{ animation: zoom.k === 1 ? "lv-drift 90s ease-in-out infinite" : undefined }}>
            <div
              className="h-full w-full"
              style={{
                transformOrigin: "0 0",
                transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.k})`,
                transition: zoom.smooth ? "transform .8s cubic-bezier(.5,0,.2,1), opacity .8s" : "transform .12s ease-out",
                opacity: office ? 0 : 1,
              }}
            >
              <CityScene projects={projects} bubbles={bubbles} spotlight={spotlight?.name ?? null} liveNow={liveNow} night={night} onOpen={enter} />
            </div>
          </div>
        )}
        {office && spotlight && (
          <div className="absolute inset-0" style={{ animation: "lv-in .6s ease-out", background: night ? "linear-gradient(#060b1a 0 55%, #3d3124 55%)" : "linear-gradient(#3d8fd6 0 55%, #9b7a4a 55%)" }}>
            <SiteScene project={spotlight} events={city.events.filter((e) => e.project === office)} night={night} />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                leave();
              }}
              className="absolute left-[1.5vw] top-[1.5vh] rounded-full bg-black/70 px-[1.2vw] py-[0.8vh] text-[1.6vh] font-bold text-white hover:bg-black/90"
            >
              ← Back to city
            </button>
            <p className="pointer-events-none absolute right-[1.5vw] top-[1.5vh] rounded-full bg-[#f36f24] px-[1.2vw] py-[0.8vh] text-[1.6vh] font-black tracking-widest">
              CONSTRUCTION SITE · {office}
            </p>
          </div>
        )}
        {!office && zoom.k === 1 && !city.loading && (
          <p className="pointer-events-none absolute bottom-[1vh] left-[1.5vw] text-[1.3vh] text-white/40">Scroll to zoom · click a building to visit its site</p>
        )}
      </main>

      {/* side panel */}
      <aside className="absolute bottom-[7vh] right-[1.5vw] top-[9vh] flex w-[25%] flex-col gap-[1.6vh]">
        <div className="rounded-[1.6vh] border border-white/10 bg-black/30 p-[1.8vh]">
          <p className="mb-[1.2vh] truncate text-[1.5vh] font-bold uppercase tracking-[0.25em] text-white/60">Today on site{focus ? ` · ${focus.name}` : ""}</p>
          <p className="mb-[0.8vh] text-[1.3vh] font-bold uppercase tracking-[0.2em] text-[#f36f24]">Manpower</p>
          <div className="mb-[1.6vh] grid grid-cols-3 gap-[1.2vh]">
            {[
              ["Staff", manpower.staff ? manpower.staff.toLocaleString("en-US") : "—", "#ffffff"],
              ["Supplier", "—", "#94a3b8"],
              ["HSE team", manpower.hse ? manpower.hse.toLocaleString("en-US") : "—", "#22c55e"],
            ].map(([label, n, color]) => (
              <div key={label} className="rounded-[1.2vh] bg-white/5 px-[0.6vw] py-[1.2vh] text-center">
                <p className="text-[4vh] font-black leading-none tabular-nums" style={{ color }}>
                  {n}
                </p>
                <p className="mt-[0.6vh] text-[1.3vh] leading-tight text-white/70">{label}</p>
              </div>
            ))}
          </div>
          <p className="mb-[0.8vh] text-[1.3vh] font-bold uppercase tracking-[0.2em] text-[#f36f24]">Reports today</p>
          <div className="grid grid-cols-3 gap-[1.2vh]">
            {[
              ["Checklists", today.reports, "#38bdf8"],
              ["Observations", today.observations, "#f59e0b"],
              ["Good practice", today.good, "#22c55e"],
              ["Permits", today.permits, "#a78bfa"],
              ["LSR", today.lsr, "#fb923c"],
              ["Incidents", today.incidents, "#ef4444"],
            ].map(([label, n, color]) => (
              <div key={label as string} className="rounded-[1.2vh] bg-white/5 px-[0.6vw] py-[1.2vh] text-center">
                <p className="text-[4.4vh] font-black leading-none tabular-nums" style={{ color: color as string }}>
                  {n as number}
                </p>
                <p className="mt-[0.6vh] text-[1.3vh] leading-tight text-white/70">{label as string}</p>
              </div>
            ))}
          </div>
        </div>

        {focus && (
          <div key={"m" + focus.name} className="min-h-0 flex-1 overflow-hidden rounded-[1.6vh] border border-[#22c55e]/50 bg-[#22c55e]/10 p-[2vh]" style={{ animation: "lv-in .6s ease-out" }}>
            <p className="truncate text-[1.4vh] font-bold uppercase tracking-[0.2em] text-[#4ade80]">HSE Manager · {focus.name}</p>
            {manager ? (
              <div className="mt-[1.6vh] flex items-center gap-[1.2vw]">
                {managerPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={managerPhoto} alt="" className="h-[13vh] w-[13vh] shrink-0 rounded-full border-4 border-[#22c55e]/70 object-cover" />
                ) : (
                  <div className="grid h-[13vh] w-[13vh] shrink-0 place-items-center rounded-full border-4 border-[#22c55e]/70 bg-white/10 text-[5vh] font-black">{manager.name[0]}</div>
                )}
                <div className="min-w-0">
                  <p className="text-[3vh] font-black leading-tight">{manager.name}</p>
                  <p className="mt-[0.6vh] text-[1.9vh] font-bold text-white/90">{manager.phone}</p>
                  <p className="mt-[0.4vh] break-all text-[1.7vh] text-white/80">{manager.email}</p>
                </div>
              </div>
            ) : (
              <p className="mt-[1.6vh] text-[1.8vh] text-white/60">No HSE manager listed for this project.</p>
            )}
          </div>
        )}

        {!focus && spotlight && (
          <div key={spotlight.name} className="min-h-0 flex-1 overflow-hidden rounded-[1.6vh] border border-[#f36f24]/50 bg-[#f36f24]/10 p-[2vh]" style={{ animation: "lv-in .6s ease-out" }}>
            <p className="truncate text-[1.4vh] font-bold uppercase tracking-[0.2em] text-[#f36f24]">Spotlight · {spotlight.region}</p>
            <p className="mt-[0.6vh] text-[4vh] font-black leading-tight">{spotlight.name}</p>
            <div className="mt-[1.4vh] grid grid-cols-2 gap-[1.2vh] text-[1.5vh]">
              <Stat label="Permits" value={spotlight.totals ? spotlight.totals.permits.toLocaleString("en-US") : "…"} />
              <Stat label="Injuries" value={spotlight.totals ? spotlight.totals.injuries.toLocaleString("en-US") : "…"} warn={!!spotlight.totals?.injuries} />
              <Stat label="LSR" value={spotlight.totals ? spotlight.totals.lsr.toLocaleString("en-US") : "…"} warn={!!spotlight.totals?.lsr} />
              <Stat label="Observations" value={spotlight.totals ? spotlight.totals.observations.toLocaleString("en-US") : "…"} />
            </div>
            <p className="mt-[1.4vh] text-[1.4vh] text-white/60">
              Last activity: {spotlight.lastActivity ? timeAgo(spotlight.lastActivity, now) : "—"}
            </p>
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between gap-2 text-[1.2vh] text-white/50">
          <span className="flex items-center gap-1.5"><i className="inline-block h-[1vh] w-[1vh] rounded-full bg-emerald-500" /> Safe</span>
          <span className="flex items-center gap-1.5"><i className="inline-block h-[1vh] w-[1vh] rounded-full bg-amber-500" /> Needs attention</span>
          <span className="flex items-center gap-1.5"><i className="inline-block h-[1vh] w-[1vh] rounded-full bg-red-500" /> Incident (24 h)</span>
          <span>Height = reports this month</span>
        </div>
      </aside>

      {/* ticker */}
      <footer className="absolute inset-x-0 bottom-0 flex h-[6vh] items-center overflow-hidden border-t border-white/10 bg-black/60">
        <div className="z-10 flex h-full shrink-0 items-center bg-[#f36f24] px-[1.5vw] text-[1.9vh] font-black tracking-widest">LATEST</div>
        <div className="relative flex-1 overflow-hidden">
          {ticker.length > 0 && (
            <div className="flex w-max whitespace-nowrap" style={{ animation: `lv-ticker ${Math.max(60, ticker.length * 7)}s linear infinite` }}>
              {[0, 1].map((copy) => (
                <div key={copy} className="flex">
                  {ticker.map((e) => (
                    <span key={copy + e.id} className="flex items-center gap-[0.6vw] px-[1.6vw] text-[2vh]">
                      <i className="inline-block h-[1.1vh] w-[1.1vh] rounded-full" style={{ background: TONE[e.tone] }} />
                      <b className="text-white">{e.project}</b>
                      <span className="text-white/85">{e.title}</span>
                      {e.detail && <span className="text-white/55">· {e.detail}</span>}
                      {e.at && <span className="text-white/40">{timeAgo(e.at, now)}</span>}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        {city.error && <div className="shrink-0 px-4 text-[1.4vh] text-amber-300">Reconnecting…</div>}
      </footer>

      {/* breaking: a new injury takes over the screen */}
      {top && (
        <div key={top.id} className="absolute inset-0 z-30 flex items-center justify-center bg-black/75" style={{ animation: "lv-in .4s ease-out" }}>
          <div className="w-[64vw] overflow-hidden rounded-[2.4vh] border-4 border-red-500 bg-[#1a0b0d] text-center shadow-[0_0_120px_rgba(239,68,68,.55)]">
            <div className="h-[2vh]" style={{ background: "repeating-linear-gradient(45deg,#ef4444 0 20px,#111 20px 40px)", animation: "lv-stripes 1s linear infinite" }} />
            <div className="px-[3vw] py-[5vh]">
              <p className="text-[2.4vh] font-black tracking-[0.5em] text-red-400" style={{ animation: "lv-dot 1s infinite" }}>
                INCIDENT REPORTED
              </p>
              <p className="mt-[2vh] text-[7vh] font-black leading-tight">{top.title}</p>
              {top.detail && <p className="mt-[1vh] text-[3vh] text-white/80">{top.detail}</p>}
              <p className="mt-[3vh] text-[4vh] font-extrabold text-[#f36f24]">{top.project}</p>
              <p className="mt-[1vh] text-[2.2vh] text-white/60">{ksaTime(top.at)} · Stop, check, and work safe.</p>
            </div>
            <div className="h-[2vh]" style={{ background: "repeating-linear-gradient(45deg,#ef4444 0 20px,#111 20px 40px)", animation: "lv-stripes 1s linear infinite" }} />
          </div>
        </div>
      )}
    </div>
  );
}

/** HSE project managers and their contacts (HSE contact list, Dec 2026). */
type Contact = { name: string; email: string; phone: string };
const C = (name: string, email: string, phone: string): Contact => ({ name, email: `${email}@firstfix-ksa.com`, phone });
const WALID = C("Walid Abuagla", "wabuagla", "054 068 6783");
const KHALED = C("Khaled Albedaiwi", "kalbedaiwi", "056 408 0004");
const MUSA = C("Ajmed Musa", "amusa", "058 143 2156");
const ALAM = C("Mohammad Alam", "mnalam", "059 508 1303");
const ALTOFEL = C("Altofel Alzahrany", "aalzahrany", "055 202 9720");
/** Each project on the live screen → its HSE manager. */
const HSE_MANAGER: Record<string, Contact> = {
  MISK: C("Langton Joseph", "ljoseph", "050 422 8701"),
  KKIA: KHALED, "KKIA (AUP)": KHALED, "KKIA (SILZ)": KHALED, "Six Sense": KHALED,
  KSP: C("Ali Shawky Elzekaity", "aelzekaity", "056 677 3639"),
  RCRC: C("Ahmed Jaidi", "ajaidi", "055 109 6568"),
  "Diriyah Square": C("Mohammed Aquib Shaikh", "maquib", "059 996 8126"),
  "Al-Qiddya Hotels": C("Abid Khan Gul Khitab", "akhitab", "059 653 3550"),
  ADF: WALID,
  "Exhibition Centre": C("Haissam El Chaar", "helchaar", "056 698 6644"),
  KSKD: C("Azmat Khan", "a.zkhan", "054 718 1782"),
  P06: MUSA, P09: MUSA,
  ROSEWOOD: ALAM, WELLNESS: ALAM,
  CEER: ALTOFEL, Oceanarium: ALTOFEL,
  "Al-Arab Hospital": C("Moataz El Sherbiny", "Melsherbiny", "053 027 5132"),
  "Al-Madinah": C("Mohamad Saade Tabikh", "mtabikh", "050 032 4886"),
  SEVEN: C("Albaraa Waked", "awaked", "056 165 8266"),
};
const digits = (t: string) => t.replace(/\D/g, "");
/** The manager's photo from the org chart, matched by phone number. */
const photoOf = (c: Contact) => REGIONAL_TEAM.find((p) => digits(p.phone ?? "") === digits(c.phone))?.photoUrl ?? null;

type TickerItem = { id: string; project: string; title: string; detail: string; tone: LiveEvent["tone"]; at: string };

function short(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return n.toLocaleString("en-US");
}

/**
 * The bottom ticker: the newest reports of every kind (checklists kept to a
 * few so they don't crowd the rest), mixed with a figure about each project.
 */
function buildTicker(events: LiveEvent[], projects: LiveProject[]): TickerItem[] {
  let checklists = 0;
  const news: TickerItem[] = [];
  for (const e of events) {
    if (e.kind === "checklist" && ++checklists > 4) continue;
    news.push(e);
    if (news.length >= 14) break;
  }
  const turn = Math.floor(Date.now() / 600_000); // the facts change every 10 minutes
  const facts: TickerItem[] = [];
  projects.forEach((p, i) => {
    const t = p.totals;
    const options: [string, string, LiveEvent["tone"]][] = [];
    if (t?.safeHours) options.push(["Safe man-hours", short(t.safeHours), "good"]);
    if (t?.goodPractices) options.push(["Good practices", short(t.goodPractices), "good"]);
    if (t?.observations) options.push(["Observations", short(t.observations), "info"]);
    if (t?.permits) options.push(["Permits issued", short(t.permits), "info"]);
    if (p.manpower.hse) options.push(["HSE team", `${p.manpower.hse} on site`, "good"]);
    if (p.manpower.staff) options.push(["Staff", `${short(p.manpower.staff)} on the roster`, "info"]);
    if (p.daysSafe !== null) options.push(["Days since recordable", String(p.daysSafe), "good"]);
    if (!options.length) return;
    const [title, detail, tone] = options[(i + turn) % options.length];
    facts.push({ id: `f${p.name}`, project: p.name, title, detail, tone, at: "" });
  });
  // Alternate: a report, a project figure, a report…
  const out: TickerItem[] = [];
  for (let i = 0; i < Math.max(news.length, facts.length); i++) {
    if (news[i]) out.push(news[i]);
    if (facts[i]) out.push(facts[i]);
  }
  return out.slice(0, 30);
}

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className="rounded-[1vh] bg-black/30 px-[0.8vw] py-[1vh]">
      <p className={`text-[3.4vh] font-black leading-none tabular-nums ${warn ? "text-amber-400" : "text-white"}`}>{value}</p>
      <p className="mt-[0.4vh] text-[1.3vh] text-white/60">{label}</p>
    </div>
  );
}
