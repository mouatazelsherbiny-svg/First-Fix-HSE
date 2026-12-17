"use client";

/**
 * The "Project City" drawn in SVG, seen from the front: one building per
 * project, standing in rows along the streets, grouped into districts by
 * region (Western Region, Riyadh in the middle, Amaala). Building height
 * follows the reports filed this month, a crane works on sites that reported
 * today, the beacon shows the site's status and live events pop up above it.
 */

import { memo, useMemo } from "react";
import type { LiveEvent, LiveProject, Region } from "@/lib/useLiveCity";
import { Walker, Worker, WORKER_CSS } from "@/components/live/Workers";
import { FitPill } from "@/components/live/FitPill";

const GX = 205; // column spacing
const GY = 300; // row spacing (rows further back sit higher)
const BW = 104; // building width
const BD = 38; // roof depth as seen from the front
const FH = 14; // floor height
const MAX_FLOORS = 10;

const DISTRICTS: { region: Region; cols: number; label: string }[] = [
  { region: "Western Region", cols: 2, label: "WESTERN REGION" },
  { region: "Riyadh", cols: 4, label: "RIYADH" },
  { region: "Amaala", cols: 2, label: "AMAALA · RED SEA" },
];

export interface Bubble {
  key: string;
  event: LiveEvent;
}

export type OpenFn = (project: string, rect: DOMRect) => void;

type Pt = { x: number; y: number };

/** A building: its project and where it stands (cx = centre, gy = ground line of its front). */
interface Placed {
  p: LiveProject;
  cx: number;
  gy: number;
  row: number;
}

interface Plate {
  label: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cols: number[];
  rows: number[];
  sea: boolean;
}

const TONE: Record<LiveEvent["tone"], string> = { good: "#22c55e", info: "#38bdf8", warn: "#f59e0b", alert: "#ef4444" };
const ICON: Record<LiveEvent["kind"], string> = {
  checklist: "✔",
  observation: "👁",
  good: "★",
  permit: "📄",
  lsr: "⚠",
  incident: "✚",
  closed: "✔",
};

const pts = (a: Pt[]) => a.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
const floorsOf = (p: LiveProject, maxReports: number) => 2 + Math.round(((MAX_FLOORS - 2) * p.reportsThisMonth) / Math.max(30, maxReports));

/** Districts side by side with Riyadh in the middle; inside each, buildings in a grid along the streets. */
function layout(projects: LiveProject[]) {
  const placed: Placed[] = [];
  const plates: Plate[] = [];
  let col = 0;
  for (const d of DISTRICTS) {
    const list = projects.filter((p) => p.region === d.region);
    if (!list.length) continue;
    const cols = Math.min(d.cols, list.length);
    const rows = Math.ceil(list.length / cols);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < cols; i++) xs.push((col + i) * GX);
    for (let r = 0; r < rows; r++) ys.push(r * GY);
    list.forEach((p, k) => placed.push({ p, cx: xs[k % cols], gy: ys[Math.floor(k / cols)], row: Math.floor(k / cols) }));
    plates.push({ label: d.label, x0: xs[0] - GX / 2 + 8, x1: xs[xs.length - 1] + GX / 2 - 8, y0: -GY / 2 - 30, y1: ys[ys.length - 1] + GY / 2 - 40, cols: xs, rows: ys, sea: d.region === "Amaala" });
    col += cols + 1; // an avenue between districts
  }
  return { placed, plates };
}


/** Top of the roof (screen y) of a building. */
function roofY(q: Placed, maxReports: number) {
  return q.gy - floorsOf(q.p, maxReports) * FH - BD;
}

function Building({ q, maxReports, night, spot, live, part, onOpen }: { q: Placed; maxReports: number; night: boolean; spot: boolean; live: boolean; part: "body" | "label"; onOpen?: OpenFn }) {
  const { p, cx, gy } = q;
  const floors = floorsOf(p, maxReports);
  const h = floors * FH;
  const x0 = cx - BW / 2;
  const x1 = cx + BW / 2;
  const top = gy - h; // top of the front face
  const seed = hash(p.name);
  const tint = ["#d9dde3", "#c9d1da", "#e4ded5", "#cfd6d2"][seed % 4];
  const alert = p.status === "alert";
  const beacon = p.status === "alert" ? "#ef4444" : p.status === "warn" ? "#f59e0b" : "#22c55e";
  const open = (e: React.SyntheticEvent<SVGGElement>) => {
    e.stopPropagation();
    onOpen?.(p.name, e.currentTarget.getBoundingClientRect());
  };
  const counts = p.totals ? [p.totals.observations.toLocaleString("en-US"), p.totals.incidents.toLocaleString("en-US")] : null;

  if (part === "label") {
    // Name pin above the roof, arrow down to the building; observations and incidents on the pavement in front.
    const pinY = roofY(q, maxReports) - 46;
    return (
      <g>
        <g transform={`translate(${cx} ${pinY})`} data-project={p.name} style={{ cursor: onOpen ? "zoom-in" : undefined }} onClick={open}>
          <line x1={0} y1={18} x2={0} y2={34} stroke={spot ? "#f36f24" : "#e2e8f0"} strokeWidth={3} />
          <polygon points="-8,30 8,30 0,42" fill={spot ? "#f36f24" : "#e2e8f0"} />
          <FitPill height={36} fontSize={17} fontWeight={800} fill={spot ? "#f36f24" : "#0b1220"} opacity={0.94} stroke={spot ? "#fff" : "#e2e8f0"}>
            {p.name}
          </FitPill>
        </g>
        {counts && (
          <g transform={`translate(${cx} ${gy + 34})`} pointerEvents="none">
            <FitPill height={26} fontSize={13} fontWeight={800} padX={12} opacity={0.9} stroke="#ffffff33">
              <tspan fill="#38bdf8">SOR</tspan> {counts[0]}
              <tspan dx={10} fill="#f87171">Incidents</tspan> {counts[1]}
            </FitPill>
          </g>
        )}
      </g>
    );
  }

  const windows: JSX.Element[] = [];
  for (let f = 0; f < floors - 1; f++) {
    for (let w = 0; w < 4; w++) {
      const lit = night ? (seed + f * 7 + w * 3) % 5 !== 0 : false;
      windows.push(
        <rect
          key={`${f}-${w}`}
          x={x0 + 10 + w * ((BW - 20) / 4)}
          y={gy - (f + 1) * FH + 3}
          width={(BW - 20) / 4 - 6}
          height={FH - 6}
          fill={live ? "#fde047" : night ? (lit ? "#ffd27a" : "#1e293b") : "#7cc4f0"}
          opacity={live ? 1 : night ? (lit ? 0.95 : 0.7) : 0.8}
        />
      );
    }
  }
  const crane = p.reportsToday > 0;
  const mast = { x: x1 - 16, y: top - BD / 2 };
  const swing = 9 + (seed % 7);
  const padX0 = cx - GX * 0.4;
  const padX1 = cx + GX * 0.4;

  return (
    <g onClick={open} data-project={p.name} style={{ cursor: onOpen ? "zoom-in" : undefined }}>
      {/* pavement around the building, zebra crossing in front */}
      <rect x={padX0} y={gy - BD - 10} width={padX1 - padX0} height={BD + 34} rx={6} fill="#4b5563" />
      <rect x={padX0} y={gy - BD - 14} width={padX1 - padX0} height={BD + 34} rx={6} fill="#8b929c" stroke="#a8afb8" strokeWidth={2} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={cx - 40 + i * 14} y={gy + 22} width={8} height={18} fill="#e5e7eb" opacity={0.75} />
      ))}
      {live && (
        <>
          <ellipse cx={cx} cy={gy - BD / 2} rx={GX * 0.5} ry={BD + 14} fill="#22d3ee" opacity={0.16} className="lc-blink-fast" />
          <ellipse cx={cx} cy={gy - BD / 2} rx={GX * 0.5} ry={BD + 14} fill="none" stroke="#22d3ee" strokeWidth={6} className="lc-pulse-fast" style={{ filter: "drop-shadow(0 0 14px #22d3ee)" }} />
          <ellipse cx={cx} cy={gy - BD / 2} rx={GX * 0.5} ry={BD + 14} fill="none" stroke="#fde047" strokeWidth={3} className="lc-pulse" style={{ animationDelay: ".5s" }} />
        </>
      )}
      {(alert || spot) && (
        <ellipse cx={cx} cy={gy - BD / 2} rx={GX * 0.46} ry={BD + 10} fill="none" stroke={alert ? "#ef4444" : "#f36f24"} strokeWidth={4} className={alert ? "lc-pulse-fast" : "lc-pulse"} />
      )}
      {/* shadow, roof (seen from above), front face */}
      <rect x={x0 + 8} y={gy - 6} width={BW} height={10} fill="#000" opacity={0.25} />
      <polygon points={pts([{ x: x0, y: top }, { x: x1, y: top }, { x: x1 - 8, y: top - BD }, { x: x0 + 8, y: top - BD }])} fill={tint} style={{ filter: "brightness(1.08)" }} />
      <rect x={x0} y={top} width={BW} height={h} fill={tint} style={{ filter: "brightness(0.86)" }} />
      <rect x={x1 - 10} y={top} width={10} height={h} fill="#000" opacity={0.12} />
      {alert && <rect x={x0} y={top} width={BW} height={h} fill="#ef4444" opacity={0.22} className="lc-blink" />}
      {windows}
      {/* First Fix orange band on the top floor */}
      <rect x={x0} y={top + 2} width={BW} height={5} fill="#f36f24" />
      {/* entrance */}
      <rect x={cx - 10} y={gy - 18} width={20} height={18} fill="#334155" />
      {/* roof scaffold: the building is still going up */}
      <polyline points={pts([{ x: x0 + 8, y: top - BD - 12 }, { x: x1 - 8, y: top - BD - 12 }])} stroke="#f59e0b" strokeWidth={1.5} opacity={0.8} />
      {[x0 + 8, cx, x1 - 8].map((x, i) => (
        <line key={i} x1={x} y1={top - BD} x2={x} y2={top - BD - 12} stroke="#f59e0b" strokeWidth={1.5} opacity={0.8} />
      ))}
      {/* crew: someone hammering and an HSE inspector on sites that reported today */}
      {p.reportsToday > 0 ? (
        <>
          <g transform={`translate(${x0 - 12} ${gy + 6}) scale(1.15)`}>
            <Worker seed={seed} kind="hammer" />
          </g>
          <Walker seed={seed + 3} kind="inspector" scale={1.15} speed={9} route={[{ x: cx + 18, y: gy + 12 }, { x: x1 + 26, y: gy + 12 }]} />
        </>
      ) : p.reportsThisMonth > 0 ? (
        <g transform={`translate(${x0 - 12} ${gy + 6}) scale(1.15)`}>
          <Worker seed={seed} kind="stand" />
        </g>
      ) : null}
      {/* cones for open observations */}
      {Array.from({ length: Math.min(3, p.openObservations) }, (_, i) => {
        const c = { x: x1 + 10 + i * 14, y: gy + 2 };
        return <polygon key={i} points={pts([{ x: c.x - 5, y: c.y }, { x: c.x + 5, y: c.y }, { x: c.x, y: c.y - 13 }])} fill="#f97316" stroke="#fff" strokeWidth={0.8} />;
      })}
      {/* tower crane on sites that reported today */}
      {crane && (
        <g>
          <line x1={mast.x} y1={mast.y} x2={mast.x} y2={mast.y - 64} stroke="#fbbf24" strokeWidth={3} />
          <g style={{ transformOrigin: `${mast.x}px ${mast.y - 64}px`, animation: `lc-swing ${swing}s ease-in-out infinite alternate` }}>
            <line x1={mast.x - 22} y1={mast.y - 64} x2={mast.x + 70} y2={mast.y - 64} stroke="#fbbf24" strokeWidth={3} />
            <rect x={mast.x - 30} y={mast.y - 68} width={10} height={8} fill="#64748b" />
            <line x1={mast.x + 54} y1={mast.y - 64} x2={mast.x + 54} y2={mast.y - 32} stroke="#cbd5e1" strokeWidth={1} className="lc-hook" />
            <rect x={mast.x + 48} y={mast.y - 32} width={12} height={7} fill="#f36f24" className="lc-hook" />
          </g>
        </g>
      )}
      {/* status beacon */}
      <line x1={x0 + 22} y1={top - BD / 2} x2={x0 + 22} y2={top - BD / 2 - 16} stroke="#94a3b8" strokeWidth={2} />
      <circle cx={x0 + 22} cy={top - BD / 2 - 20} r={alert ? 9 : 7} fill={beacon} className={p.status === "ok" ? "lc-glow" : alert ? "lc-blink-fast" : "lc-blink"} style={{ filter: `drop-shadow(0 0 10px ${beacon})` }} />
    </g>
  );
}

function BubbleView({ b, at }: { b: Bubble; at: Pt }) {
  const e = b.event;
  const text = `${ICON[e.kind]}  ${e.title}${e.detail ? " — " + e.detail : ""}`;
  const shown = text.length > 42 ? text.slice(0, 41) + "…" : text;
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <g className="lc-bubble">
        <FitPill height={48} fontSize={22} padX={24} y={-8} opacity={1} stroke={TONE[e.tone]} strokeWidth={3}>
          {shown}
        </FitPill>
        <polygon points={`-10,16 10,16 0,30`} fill={TONE[e.tone]} />
      </g>
    </g>
  );
}

const CAR = ["#ef4444", "#f8fafc", "#3b82f6", "#facc15", "#111827", "#9ca3af", "#22c55e"];

/**
 * The town around the districts: streets running across and back, with
 * pavements, lane markings, trees and street lamps, traffic both ways and
 * people walking.
 */
const Streets = memo(function Streets({ box, night }: { box: { x0: number; x1: number; y0: number; y1: number }; night: boolean }) {
  const X0 = box.x0 - 1500;
  const X1 = box.x1 + 1500;
  const Y0 = box.y0 - 1000;
  const Y1 = box.y1 + 1000;
  const across: number[] = []; // streets running left-right, between the rows
  for (let y = -GY / 2 - 20 - GY * 4; y <= Y1; y += GY) across.push(y);
  const back: number[] = []; // streets running back from the viewer, down the avenues between districts
  for (let x = 2 * GX - 5 * GX * 3; x <= X1; x += 5 * GX) back.push(x);
  const lines: { a: Pt; b: Pt; key: string; horiz: boolean }[] = [
    ...across.map((y) => ({ a: { x: X0, y }, b: { x: X1, y }, key: "h" + y, horiz: true })),
    ...back.map((x) => ({ a: { x, y: Y0 }, b: { x, y: Y1 }, key: "v" + x, horiz: false })),
  ];
  return (
    <g>
      <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={night ? "#1b1f25" : "#2a2e35"} />
      {lines.map(({ a, b, key }) => (
        <g key={key}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5b616b" strokeWidth={60} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#202328" strokeWidth={46} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#facc15" strokeWidth={2.5} strokeDasharray="22 18" opacity={0.7} />
        </g>
      ))}
      {/* trees and lamps */}
      {lines.map(({ a, b, key, horiz }, li) => {
        const len = horiz ? b.x - a.x : b.y - a.y;
        return Array.from({ length: Math.floor(len / 320) }, (_, i) => {
          const t = 160 + i * 320;
          const q = horiz ? { x: a.x + t, y: a.y + (i % 2 ? 36 : -36) } : { x: a.x + (i % 2 ? 36 : -36), y: a.y + t };
          return (i + li) % 3 === 0 ? (
            <g key={key + i}>
              <line x1={q.x} y1={q.y} x2={q.x} y2={q.y - 44} stroke="#475569" strokeWidth={3} />
              <circle cx={q.x} cy={q.y - 46} r={5} fill={night ? "#fde68a" : "#cbd5e1"} style={night ? { filter: "drop-shadow(0 0 10px #fde68a)" } : undefined} />
            </g>
          ) : (
            <g key={key + i}>
              <ellipse cx={q.x + 4} cy={q.y + 2} rx={12} ry={5} fill="#000" opacity={0.3} />
              <rect x={q.x - 2} y={q.y - 16} width={4} height={16} fill="#78350f" />
              <circle cx={q.x} cy={q.y - 26} r={15} fill={(i + li) % 2 ? "#15803d" : "#16a34a"} />
            </g>
          );
        });
      })}
      {/* traffic */}
      {lines.map(({ a, b, key, horiz }, li) => {
        if (li % 2) return null;
        const len = horiz ? b.x - a.x : b.y - a.y;
        const off = (q: Pt, k: number) => (horiz ? { x: q.x, y: q.y + k } : { x: q.x + k, y: q.y });
        return [
          { from: off(a, 11), to: off(b, 11) },
          { from: off(b, -11), to: off(a, -11) },
        ].map((ln, k) => {
          const dur = len / (80 + (li % 3) * 20);
          return (
            <g key={key + k}>
              <animateMotion dur={`${dur.toFixed(1)}s`} begin={`-${((dur * (li * 0.37 + k * 0.21)) % dur).toFixed(1)}s`} repeatCount="indefinite" rotate="auto" path={`M ${ln.from.x.toFixed(1)},${ln.from.y.toFixed(1)} L ${ln.to.x.toFixed(1)},${ln.to.y.toFixed(1)}`} />
              <rect x={-17} y={-7} width={34} height={16} rx={5} fill="#000" opacity={0.3} />
              <rect x={-17} y={-9} width={34} height={16} rx={5} fill={CAR[(li * 3 + k) % CAR.length]} />
              <rect x={2} y={-7} width={8} height={12} rx={2} fill="#93c5fd" opacity={0.9} />
              <rect x={-12} y={-7} width={6} height={12} rx={2} fill="#93c5fd" opacity={0.6} />
              {night && <circle cx={18} cy={-1} r={3} fill="#fef3c7" />}
            </g>
          );
        });
      })}
      {/* people on the pavements */}
      {lines.map(({ a, b, key, horiz }, li) => {
        const side = li % 2 ? 27 : -27;
        const from = horiz ? { x: a.x, y: a.y + side } : { x: a.x + side, y: a.y };
        const to = horiz ? { x: b.x, y: b.y + side } : { x: b.x + side, y: b.y };
        return <Walker key={key + "w"} seed={li * 7 + 2} kind={li % 4 === 0 ? "carry" : "walk"} scale={1.1} speed={16} route={[from, to]} />;
      })}
    </g>
  );
});

function CityScene({ projects, bubbles, spotlight, liveNow = [], night, onOpen }: { projects: LiveProject[]; bubbles: Bubble[]; spotlight: string | null; liveNow?: string[]; night: boolean; onOpen?: OpenFn }) {
  const { placed, plates } = useMemo(() => layout(projects), [projects]);
  const maxReports = Math.max(0, ...projects.map((p) => p.reportsThisMonth));

  const bounds = useMemo(() => {
    if (!plates.length) return { x0: 0, x1: 100, y0: 0, y1: 100 };
    return { x0: Math.min(...plates.map((p) => p.x0)), x1: Math.max(...plates.map((p) => p.x1)), y0: Math.min(...plates.map((p) => p.y0)), y1: Math.max(...plates.map((p) => p.y1)) };
  }, [plates]);
  const box = `${bounds.x0 - 40} ${bounds.y0 - 210} ${bounds.x1 - bounds.x0 + 80} ${bounds.y1 - bounds.y0 + 300}`;

  // Back rows first, so the front rows stand in front of them.
  const order = [...placed].sort((a, b) => a.row - b.row || a.cx - b.cx);
  const where = new Map(placed.map((q) => [q.p.name, q]));

  return (
    <svg viewBox={box} className="h-full w-full" preserveAspectRatio="xMidYMid meet" style={{ fontFamily: "inherit", overflow: "visible" }}>
      <style>{`
        @keyframes lc-swing { from { transform: scaleX(1) } to { transform: scaleX(-0.55) } }
        @keyframes lc-hookk { 0%,100% { transform: translateY(0) } 50% { transform: translateY(14px) } }
        .lc-hook { animation: lc-hookk 5s ease-in-out infinite }
        @keyframes lc-blinkk { 0%,100% { opacity: 1 } 50% { opacity: .25 } }
        .lc-blink { animation: lc-blinkk 1.6s ease-in-out infinite }
        .lc-blink-fast { animation: lc-blinkk .6s ease-in-out infinite }
        @keyframes lc-glowk { 0%,100% { opacity: 1 } 50% { opacity: .6 } }
        .lc-glow { animation: lc-glowk 3s ease-in-out infinite }
        @keyframes lc-pulsek { 0% { transform: scale(.7); opacity: .9 } 100% { transform: scale(1.25); opacity: 0 } }
        .lc-pulse, .lc-pulse-fast { transform-box: fill-box; transform-origin: center; animation: lc-pulsek 2.4s ease-out infinite }
        .lc-pulse-fast { animation-duration: 1.1s }
        @keyframes lc-bubblek { 0% { transform: translateY(30px) scale(.6); opacity: 0 } 8% { transform: translateY(0) scale(1.08); opacity: 1 } 14% { transform: scale(1) } 85% { opacity: 1; transform: translateY(-26px) } 100% { opacity: 0; transform: translateY(-40px) } }
        .lc-bubble { animation: lc-bubblek 9s ease-out forwards }
        ${WORKER_CSS}
        @keyframes lc-wave { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -60 } }
      `}</style>
      <defs>
        <pattern id="lc-asphalt" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#33363c" />
          <circle cx="5" cy="7" r="1" fill="#41454c" />
          <circle cx="22" cy="3" r="0.8" fill="#2a2d32" />
          <circle cx="31" cy="18" r="1.1" fill="#3e4249" />
          <circle cx="12" cy="26" r="0.9" fill="#2a2d32" />
          <circle cx="27" cy="34" r="1" fill="#41454c" />
          <circle cx="37" cy="9" r="0.7" fill="#3a3e45" />
          <circle cx="8" cy="37" r="0.8" fill="#3a3e45" />
        </pattern>
      </defs>

      <Streets box={bounds} night={night} />

      {/* districts: a block with a ring road, streets between rows and columns, crews walking */}
      {plates.map((pl) => {
        const ring = [
          { x: pl.x0, y: pl.y0 },
          { x: pl.x1, y: pl.y0 },
          { x: pl.x1, y: pl.y1 },
          { x: pl.x0, y: pl.y1 },
        ];
        const mine = placed.filter((q) => q.cx >= pl.x0 && q.cx <= pl.x1);
        const crew = Math.min(8, 3 + mine.reduce((s, q) => s + q.p.reportsToday, 0));
        const midRows = pl.rows.slice(0, -1).map((y) => y + GY / 2 - 40);
        const midCols = pl.cols.slice(0, -1).map((x) => x + GX / 2);
        return (
          <g key={pl.label}>
            {pl.sea && (
              <g>
                <rect x={pl.x1 + 50} y={pl.y0 - 40} width={420} height={pl.y1 - pl.y0 + 100} fill="#0e3a5c" opacity={0.85} />
                {[0, 1, 2, 3, 4].map((i) => (
                  <path key={i} d={`M ${pl.x1 + 90 + (i % 2) * 40} ${pl.y0 + 20 + i * 120} l 220 0`} stroke="#5ec4ff" strokeWidth={2} strokeDasharray="14 16" opacity={0.5} style={{ animation: `lc-wave ${4 + i}s linear infinite` }} />
                ))}
              </g>
            )}
            <rect x={pl.x0} y={pl.y0 + 14} width={pl.x1 - pl.x0} height={pl.y1 - pl.y0} rx={18} fill="#0b0f17" />
            <rect x={pl.x0} y={pl.y0} width={pl.x1 - pl.x0} height={pl.y1 - pl.y0} rx={18} fill="url(#lc-asphalt)" stroke="#9ca3af" strokeWidth={3} />
            {midRows.map((y) => (
              <line key={"r" + y} x1={pl.x0} y1={y} x2={pl.x1} y2={y} stroke="#facc15" strokeWidth={1.5} strokeDasharray="14 14" opacity={0.6} />
            ))}
            {midCols.map((x) => (
              <line key={"c" + x} x1={x} y1={pl.y0} x2={x} y2={pl.y1} stroke="#facc15" strokeWidth={1.5} strokeDasharray="14 14" opacity={0.6} />
            ))}
            {Array.from({ length: crew }, (_, i) => (
              <Walker key={i} seed={i * 13 + Math.round(pl.x0) + 1} kind={i % 3 === 2 ? "carry" : "walk"} scale={1.15} speed={18 + (i % 4) * 3} closed route={i % 2 ? ring : [...ring].reverse()} />
            ))}
            {midRows.map((y, i) => (
              <Walker key={"s" + i} seed={i * 17 + Math.round(pl.x0) + 11} kind={i % 2 ? "carry" : "walk"} scale={1.15} speed={16} route={[{ x: pl.x0 + 10, y: y + 4 }, { x: pl.x1 - 10, y: y + 4 }]} />
            ))}
          </g>
        );
      })}

      {(["body", "label"] as const).map((part) =>
        order.map((q) => <Building key={part + q.p.name} q={q} part={part} maxReports={maxReports} night={night} spot={spotlight === q.p.name} live={liveNow.includes(q.p.name)} onOpen={onOpen} />)
      )}

      {plates.map((pl) => {
        const w = pl.label.length * 24 + 50;
        return (
          <g key={"n" + pl.label} transform={`translate(${(pl.x0 + pl.x1) / 2} ${pl.y1 + 50})`}>
            <rect x={-w / 2} y={-34} width={w} height={48} rx={24} fill="#0b1220" opacity={0.9} />
            <text textAnchor="middle" y={2} fontSize={30} fontWeight={900} letterSpacing={6} fill="#f36f24">
              {pl.label}
            </text>
          </g>
        );
      })}

      {bubbles.map((b) => {
        const q = where.get(b.event.project);
        if (!q) return null;
        return <BubbleView key={b.key} b={b} at={{ x: q.cx, y: roofY(q, maxReports) - 96 }} />;
      })}
    </svg>
  );
}

export default memo(CityScene);
