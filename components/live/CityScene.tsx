"use client";

/**
 * The isometric "Project City" drawn in SVG: one building per project,
 * grouped into districts by region. Building height follows the reports
 * filed this month, a crane works on sites that reported today, the beacon
 * shows the site's status and live events pop up above the building.
 */

import { memo, useMemo } from "react";
import type { LiveEvent, LiveProject, Region } from "@/lib/useLiveCity";
import { Walker, Worker, WORKER_CSS } from "@/components/live/Workers";

const TW = 270; // tile width
const TH = 135; // tile height
const FH = 15; // floor height
const DISTRICTS: { region: Region; cols: number; label: string; ground: string; edge: string }[] = [
  { region: "Riyadh", cols: 4, label: "RIYADH", ground: "#2a2f3a", edge: "#3a4150" },
  { region: "Western Region", cols: 3, label: "WESTERN REGION", ground: "#29313a", edge: "#38434f" },
  { region: "Amaala", cols: 3, label: "AMAALA · RED SEA", ground: "#2b3236", edge: "#3b4549" },
];

export interface Bubble {
  key: string;
  event: LiveEvent;
}

export type OpenFn = (project: string, rect: DOMRect) => void;

interface Placed {
  p: LiveProject;
  c: number;
  r: number;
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

const iso = (c: number, r: number) => ({ x: ((c - r) * TW) / 2, y: ((c + r) * TH) / 2 });
const pts = (a: { x: number; y: number }[]) => a.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Riyadh (the biggest district) on the left; Western Region above Amaala on
 * the right, so the city fills a wide screen. Positions are in half-tiles:
 * x = c - r across the screen, y = c + r down it.
 */
function layout(projects: LiveProject[]) {
  const placed: Placed[] = [];
  const plates: { label: string; ground: string; edge: string; c0: number; r0: number; cols: number; rows: number }[] = [];
  const groups = DISTRICTS.map((d) => {
    const list = projects.filter((p) => p.region === d.region);
    const cols = Math.min(d.cols, list.length);
    return { d, list, cols, rows: Math.ceil(list.length / Math.max(1, cols)) };
  });
  const [riy, west, sea] = groups;
  const rightW = Math.max(west.cols + west.rows, sea.cols + sea.rows);
  const rightH = (west.list.length ? west.cols + west.rows : 0) + (sea.list.length ? sea.cols + sea.rows : 0) + (west.list.length && sea.list.length ? 5 : 0);
  const leftH = riy.cols + riy.rows;
  const place = (g: (typeof groups)[number], left: number, top: number) => {
    if (!g.list.length) return;
    const x = left + g.rows; // origin tile's top corner, half-tiles
    let y = top;
    if ((x + y) % 2) y += 1;
    const c0 = (x + y) / 2;
    const r0 = (y - x) / 2;
    g.list.forEach((p, k) => placed.push({ p, c: c0 + (k % g.cols), r: r0 + Math.floor(k / g.cols) }));
    plates.push({ label: g.d.label, ground: g.d.ground, edge: g.d.edge, c0, r0, cols: g.cols, rows: g.rows });
  };
  const H = Math.max(leftH, rightH);
  place(riy, 0, Math.round((H - leftH) / 2));
  const rx = riy.list.length ? riy.cols + riy.rows + 1 : 0;
  let ry = Math.round((H - rightH) / 2);
  place(west, rx + (rightW - (west.cols + west.rows)) / 2, ry);
  if (west.list.length) ry += west.cols + west.rows + 5; // room for the district name between them
  place(sea, rx + Math.floor((rightW - (sea.cols + sea.rows)) / 2), ry);
  return { placed, plates };
}

const short = (n: string) => (n.length > 16 ? n.slice(0, 15) + "…" : n);
const pinW = (n: string) => short(n).length * 11.5 + 30;

/** Height (y) of a building's name pin: above its roof, alternating so neighbours don't collide. */
function labelY(p: LiveProject, maxReports: number, c: number, r: number) {
  const floors = 2 + Math.round((10 * p.reportsThisMonth) / Math.max(30, maxReports));
  const top = iso(c, r);
  const roof = top.y + TH / 2 - TH * 0.24 - floors * FH;
  return roof - 78 - ((c + r) % 2 === 0 ? 0 : 44);
}

function Building({ p, c, r, maxReports, night, spot, part, onOpen }: Placed & { maxReports: number; night: boolean; spot: boolean; part: "body" | "label"; onOpen?: OpenFn }) {
  const top = iso(c, r);
  const cx = top.x;
  const cy = top.y + TH / 2;
  const k = 0.24; // half footprint as a share of the tile
  const L = { x: cx - TW * k, y: cy };
  const B = { x: cx, y: cy + TH * k };
  const R = { x: cx + TW * k, y: cy };
  const T = { x: cx, y: cy - TH * k };
  const floors = 2 + Math.round((10 * p.reportsThisMonth) / Math.max(30, maxReports));
  const h = floors * FH;
  const up = (q: { x: number; y: number }, d = h) => ({ x: q.x, y: q.y - d });
  const seed = hash(p.name);
  const tint = ["#d9dde3", "#c9d1da", "#e4ded5", "#cfd6d2"][seed % 4];
  const alert = p.status === "alert";
  const beacon = p.status === "alert" ? "#ef4444" : p.status === "warn" ? "#f59e0b" : "#22c55e";

  const windows: JSX.Element[] = [];
  for (let f = 0; f < floors - 1; f++) {
    for (const [a, b, face] of [
      [L, B, "l"],
      [B, R, "r"],
    ] as const) {
      for (let w = 0; w < 4; w++) {
        const t0 = 0.1 + w * 0.21;
        const t1 = t0 + 0.14;
        const y0 = f * FH + 4;
        const y1 = f * FH + FH - 3;
        const P = (t: number, d: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - d });
        const lit = night ? (seed + f * 7 + w * 3 + (face === "l" ? 1 : 0)) % 5 !== 0 : false;
        windows.push(
          <polygon
            key={`${face}${f}-${w}`}
            points={pts([P(t0, y0), P(t1, y0), P(t1, y1), P(t0, y1)])}
            fill={night ? (lit ? "#ffd27a" : "#1e293b") : "#7cc4f0"}
            opacity={night ? (lit ? 0.95 : 0.7) : face === "l" ? 0.55 : 0.75}
          />
        );
      }
    }
  }

  const roof = [up(L), up(B), up(R), up(T)];
  const crane = p.reportsToday > 0;
  const mastBase = { x: cx + TW * 0.08, y: cy - h - TH * 0.04 };
  const swing = 9 + (seed % 7);

  // Name plates are drawn in a second pass, above every building.
  const counts = p.totals ? [p.totals.observations.toLocaleString("en-US"), p.totals.incidents.toLocaleString("en-US")] : null;
  const countW = counts ? (counts[0].length + counts[1].length) * 11 + 96 : 0;
  if (part === "label") return (
    <g>
      {/* observations and incidents, on the pavement in front of the building */}
      {counts && (
        <g transform={`translate(${B.x} ${B.y + 30})`} pointerEvents="none">
          <rect x={-countW / 2} y={-15} width={countW} height={30} rx={15} fill="#0b1220" opacity={0.9} stroke="#ffffff33" />
          <circle cx={-countW / 2 + 16} cy={0} r={6} fill="#38bdf8" />
          <text x={-countW / 2 + 27} y={6} fontSize={16} fontWeight={800} fill="#fff">
            {counts[0]} <tspan fill="#94a3b8" fontWeight={600}>Obs</tspan>
            <tspan dx={12} fill="#ef4444">●</tspan> {counts[1]} <tspan fill="#94a3b8" fontWeight={600}>Inc</tspan>
          </text>
        </g>
      )}
      <g
        transform={`translate(${T.x} ${labelY(p, maxReports, c, r)})`}
        data-project={p.name}
        style={{ cursor: onOpen ? "zoom-in" : undefined }}
        onClick={(e) => {
          e.stopPropagation();
          onOpen?.(p.name, e.currentTarget.getBoundingClientRect());
        }}
      >
        {/* arrow from the name down to the building */}
        <line x1={0} y1={16} x2={0} y2={T.y - h - 34 - labelY(p, maxReports, c, r)} stroke={spot ? "#f36f24" : "#e2e8f0"} strokeWidth={3} />
        <polygon
          points={`-9,${T.y - h - 44 - labelY(p, maxReports, c, r)} 9,${T.y - h - 44 - labelY(p, maxReports, c, r)} 0,${T.y - h - 28 - labelY(p, maxReports, c, r)}`}
          fill={spot ? "#f36f24" : "#e2e8f0"}
        />
        <rect x={-pinW(p.name) / 2} y={-20} width={pinW(p.name)} height={36} rx={18} fill={spot ? "#f36f24" : "#0b1220"} opacity={0.92} stroke={spot ? "#fff" : "#e2e8f0"} strokeWidth={1.5} />
        <text textAnchor="middle" y={6} fontSize={20} fontWeight={800} fill="#fff">
          {short(p.name)}
        </text>
      </g>
    </g>
  );

  const open = (e: React.SyntheticEvent<SVGGElement>) => {
    e.stopPropagation();
    onOpen?.(p.name, e.currentTarget.getBoundingClientRect());
  };
  const S = 0.4; // concrete pad around the building
  const pad = [
    { x: cx - TW * S, y: cy },
    { x: cx, y: cy + TH * S },
    { x: cx + TW * S, y: cy },
    { x: cx, y: cy - TH * S },
  ];

  return (
    <g
      onClick={open}
      // The mouse wheel zoom (LiveScreen) finds the building under the cursor by this.
      data-project={p.name}
      style={{ cursor: onOpen ? "zoom-in" : undefined }}
    >
      {/* sidewalk with a curb, and a zebra crossing in front */}
      <polygon points={pts(pad.map((q) => ({ x: q.x, y: q.y + 5 })))} fill="#4b5563" />
      <polygon points={pts(pad)} fill="#8b929c" stroke="#a8afb8" strokeWidth={2} />
      <polygon points={pts(pad.map((q) => ({ x: cx + (q.x - cx) * 0.8, y: cy + (q.y - cy) * 0.8 })))} fill="none" stroke="#9aa1aa" strokeWidth={1} strokeDasharray="6 8" />
      {[0, 1, 2, 3, 4].map((i) => {
        const t = 0.25 + i * 0.12;
        const a = { x: pad[1].x + (pad[2].x - pad[1].x) * t, y: pad[1].y + (pad[2].y - pad[1].y) * t };
        return <line key={i} x1={a.x} y1={a.y + 8} x2={a.x - 14} y2={a.y + 15} stroke="#e5e7eb" strokeWidth={5} opacity={0.75} />;
      })}
      {/* status glow on the ground */}
      {(alert || spot) && (
        <ellipse cx={cx} cy={cy} rx={TW * 0.48} ry={TH * 0.48} fill="none" stroke={alert ? "#ef4444" : "#f36f24"} strokeWidth={4} className={alert ? "lc-pulse-fast" : "lc-pulse"} />
      )}
      {/* footprint shadow */}
      <polygon points={pts([L, B, R, T].map((q) => ({ x: q.x + 10, y: q.y + 6 })))} fill="#000" opacity={0.25} />
      {/* walls */}
      <polygon points={pts([L, B, up(B), up(L)])} fill={tint} style={{ filter: "brightness(0.62)" }} />
      <polygon points={pts([B, R, up(R), up(B)])} fill={tint} style={{ filter: "brightness(0.86)" }} />
      {alert && <polygon points={pts([L, B, R, up(R), up(B), up(L)])} fill="#ef4444" opacity={0.22} className="lc-blink" />}
      {windows}
      {/* First Fix orange band on the top floor */}
      <polygon points={pts([up(L, FH), up(B, FH), up(B, FH - 4), up(L, FH - 4)])} fill="#f36f24" />
      <polygon points={pts([up(B, FH), up(R, FH), up(R, FH - 4), up(B, FH - 4)])} fill="#f36f24" style={{ filter: "brightness(1.15)" }} />
      <polygon points={pts(roof)} fill={tint} />
      {/* scaffold on the roof: the building is still going up */}
      <polyline points={pts([up(L, h + 14), up(B, h + 14), up(R, h + 14)])} fill="none" stroke="#f59e0b" strokeWidth={1.5} opacity={0.8} />
      {[L, B, R].map((q, i) => (
        <line key={i} x1={q.x} y1={q.y - h} x2={q.x} y2={q.y - h - 14} stroke="#f59e0b" strokeWidth={1.5} opacity={0.8} />
      ))}
      {/* crew on site: someone hammering and an HSE inspector on sites that reported today */}
      {(() => {
        const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        const left = mid(L, B);
        const right = mid(B, R);
        const ux = (R.x - B.x) / Math.hypot(R.x - B.x, R.y - B.y);
        const uy = (R.y - B.y) / Math.hypot(R.x - B.x, R.y - B.y);
        if (p.reportsToday > 0)
          return (
            <>
              <g transform={`translate(${left.x - 14} ${left.y + 10}) scale(1.15)`}>
                <Worker seed={seed} kind="hammer" />
              </g>
              <Walker seed={seed + 3} kind="inspector" scale={1.15} speed={9} route={[{ x: right.x + 10 - ux * 20, y: right.y + 12 - uy * 20 }, { x: right.x + 10 + ux * 20, y: right.y + 12 + uy * 20 }]} />
            </>
          );
        if (p.reportsThisMonth > 0)
          return (
            <g transform={`translate(${left.x - 14} ${left.y + 10}) scale(1.15)`}>
              <Worker seed={seed} kind="stand" />
            </g>
          );
        return null;
      })()}
      {/* cones around open observations */}
      {Array.from({ length: Math.min(3, p.openObservations) }, (_, i) => {
        const q = { x: B.x - 26 + i * 22, y: B.y + 14 + (i % 2) * 4 };
        return <polygon key={i} points={pts([{ x: q.x - 5, y: q.y }, { x: q.x + 5, y: q.y }, { x: q.x, y: q.y - 13 }])} fill="#f97316" stroke="#fff" strokeWidth={0.8} />;
      })}
      {/* tower crane, working on sites that reported today */}
      {crane && (
        <g>
          <line x1={mastBase.x} y1={mastBase.y} x2={mastBase.x} y2={mastBase.y - 70} stroke="#fbbf24" strokeWidth={3} />
          <g style={{ transformOrigin: `${mastBase.x}px ${mastBase.y - 70}px`, animation: `lc-swing ${swing}s ease-in-out infinite alternate` }}>
            <line x1={mastBase.x - 22} y1={mastBase.y - 70} x2={mastBase.x + 78} y2={mastBase.y - 70} stroke="#fbbf24" strokeWidth={3} />
            <rect x={mastBase.x - 30} y={mastBase.y - 74} width={10} height={8} fill="#64748b" />
            <line x1={mastBase.x + 60} y1={mastBase.y - 70} x2={mastBase.x + 60} y2={mastBase.y - 36} stroke="#cbd5e1" strokeWidth={1} className="lc-hook" />
            <rect x={mastBase.x + 54} y={mastBase.y - 36} width={12} height={7} fill="#f36f24" className="lc-hook" />
          </g>
        </g>
      )}
      {/* beacon */}
      <circle cx={T.x} cy={T.y - h - 20} r={alert ? 9 : 7} fill={beacon} className={p.status === "ok" ? "lc-glow" : alert ? "lc-blink-fast" : "lc-blink"} style={{ filter: `drop-shadow(0 0 10px ${beacon})` }} />
      <line x1={T.x} y1={T.y - h} x2={T.x} y2={T.y - h - 14} stroke="#94a3b8" strokeWidth={2} />
    </g>
  );
}

function BubbleView({ b, at }: { b: Bubble; at: { x: number; y: number } }) {
  const e = b.event;
  const text = `${ICON[e.kind]}  ${e.title}${e.detail ? " — " + e.detail : ""}`;
  const shown = text.length > 42 ? text.slice(0, 41) + "…" : text;
  const w = Math.max(200, shown.length * 14 + 40);
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <g className="lc-bubble">
        <rect x={-w / 2} y={-34} width={w} height={52} rx={26} fill="#0b1220" stroke={TONE[e.tone]} strokeWidth={3} />
        <text textAnchor="middle" y={1} fontSize={25} fontWeight={700} fill="#fff">
          {shown}
        </text>
        <polygon points={`-10,18 10,18 0,32`} fill={TONE[e.tone]} />
      </g>
    </g>
  );
}

type Plate = { c0: number; r0: number; cols: number; rows: number };
const CAR = ["#ef4444", "#f8fafc", "#3b82f6", "#facc15", "#111827", "#9ca3af", "#22c55e"];

/**
 * The city between the districts: a grid of streets with sidewalks, lane
 * markings, trees and street lamps, cars driving both ways and people
 * walking on the pavements.
 */
const Streets = memo(function Streets({ plates, night }: { plates: Plate[]; night: boolean }) {
  if (!plates.length) return null;
  const cMin = Math.min(...plates.map((p) => p.c0)) - 8;
  const cMax = Math.max(...plates.map((p) => p.c0 + p.cols)) + 8;
  const rMin = Math.min(...plates.map((p) => p.r0)) - 8;
  const rMax = Math.max(...plates.map((p) => p.r0 + p.rows)) + 8;
  const even = (n: number) => n - (((n % 2) + 2) % 2);
  const along: { a: { x: number; y: number }; b: { x: number; y: number }; key: string }[] = [];
  for (let c = even(cMin); c <= cMax; c += 2) along.push({ a: iso(c, rMin), b: iso(c, rMax), key: "c" + c });
  for (let r = even(rMin); r <= rMax; r += 2) along.push({ a: iso(cMin, r), b: iso(cMax, r), key: "r" + r });
  const corners = [iso(cMin, rMin), iso(cMax, rMin), iso(cMax, rMax), iso(cMin, rMax)];
  const off = (q: { x: number; y: number }, u: { x: number; y: number }, k: number) => ({ x: q.x - u.y * k, y: q.y + u.x * k });

  return (
    <g>
      {/* city blocks: paved ground */}
      <polygon points={pts(corners)} fill={night ? "#1b1f25" : "#2a2e35"} />
      {along.map(({ a, b, key }) => (
        <g key={key}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5b616b" strokeWidth={74} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#202328" strokeWidth={56} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#facc15" strokeWidth={2.5} strokeDasharray="22 18" opacity={0.7} />
        </g>
      ))}
      {/* trees and street lamps on the pavements */}
      {along.map(({ a, b, key }, li) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        return Array.from({ length: Math.floor(len / 300) }, (_, i) => {
          const q = off({ x: a.x + u.x * (150 + i * 300), y: a.y + u.y * (150 + i * 300) }, u, 34 * (i % 2 ? 1 : -1));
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
      {/* traffic, both ways */}
      {along.map(({ a, b, key }, li) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        const lanes = [
          { from: off(a, u, 12), to: off(b, u, 12) },
          { from: off(b, u, -12), to: off(a, u, -12) },
        ];
        if (li % 2) return null;
        return lanes.map((ln, k) =>
          [0].map((n) => {
            const dur = len / (70 + ((li + n) % 3) * 20);
            return (
              <g key={key + k + n}>
                <animateMotion dur={`${dur.toFixed(1)}s`} begin={`-${((dur * (li * 0.37 + n * 0.5 + k * 0.21)) % dur).toFixed(1)}s`} repeatCount="indefinite" rotate="auto" path={`M ${ln.from.x.toFixed(1)},${ln.from.y.toFixed(1)} L ${ln.to.x.toFixed(1)},${ln.to.y.toFixed(1)}`} />
                <rect x={-17} y={-7} width={34} height={16} rx={5} fill="#000" opacity={0.3} />
                <rect x={-17} y={-9} width={34} height={16} rx={5} fill={CAR[(li * 3 + n + k) % CAR.length]} />
                <rect x={2} y={-7} width={8} height={12} rx={2} fill="#93c5fd" opacity={0.9} />
                <rect x={-12} y={-7} width={6} height={12} rx={2} fill="#93c5fd" opacity={0.6} />
                {night && <circle cx={18} cy={-1} r={3} fill="#fef3c7" />}
              </g>
            );
          })
        );
      })}
      {/* people on the pavements */}
      {along.map(({ a, b, key }, li) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        return [li % 2].map((k) => (
          <Walker key={key + "w" + k} seed={li * 7 + k * 3 + 2} kind={(li + k) % 4 === 0 ? "carry" : "walk"} scale={1.1} speed={16} route={[off(a, u, k ? 31 : -31), off(b, u, k ? 31 : -31)]} />
        ));
      })}
    </g>
  );
});

function CityScene({ projects, bubbles, spotlight, night, onOpen }: { projects: LiveProject[]; bubbles: Bubble[]; spotlight: string | null; night: boolean; onOpen?: OpenFn }) {
  const { placed, plates } = useMemo(() => layout(projects), [projects]);
  const maxReports = Math.max(0, ...projects.map((p) => p.reportsThisMonth));

  const box = useMemo(() => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const pl of plates) {
      for (const [c, r] of [
        [pl.c0, pl.r0],
        [pl.c0 + pl.cols, pl.r0],
        [pl.c0, pl.r0 + pl.rows],
        [pl.c0 + pl.cols, pl.r0 + pl.rows],
      ]) {
        const q = iso(c, r);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        y0 = Math.min(y0, q.y);
        y1 = Math.max(y1, q.y);
      }
    }
    if (!Number.isFinite(x0)) return "0 0 100 100";
    return `${x0 - 60} ${y0 - 300} ${x1 - x0 + 120} ${y1 - y0 + 400}`;
  }, [plates]);

  const order = [...placed].sort((a, b) => a.c + a.r - (b.c + b.r) || a.c - b.c);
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
        {/* asphalt: dark grey with fine grit */}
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
      <Streets plates={plates} night={night} />
      {/* district plates, roads and walking crews */}
      {plates.map((pl) => {
        const a = iso(pl.c0, pl.r0);
        const b = iso(pl.c0 + pl.cols, pl.r0);
        const c = iso(pl.c0 + pl.cols, pl.r0 + pl.rows);
        const d = iso(pl.c0, pl.r0 + pl.rows);
        const pad = (q: { x: number; y: number }, dx: number, dy: number) => ({ x: q.x + dx, y: q.y + dy });
        const ring = [pad(a, 0, -14), pad(b, 28, 0), pad(c, 0, 14), pad(d, -28, 0)];
        const path = `M ${pts(ring).replace(/ /g, " L ")} Z`;
        const isSea = pl.label.startsWith("AMAALA");
        const crew = Math.min(10, 4 + placed.filter((q) => q.c >= pl.c0 && q.c < pl.c0 + pl.cols && q.r >= pl.r0 && q.r < pl.r0 + pl.rows).reduce((s, q) => s + q.p.reportsToday, 0));
        return (
          <g key={pl.label}>
            {isSea && (
              <g>
                <polygon points={pts([pad(b, 40, -10), pad(b, 260, 100), pad(c, 260, 120), pad(c, 40, 30)])} fill="#0e3a5c" opacity={0.85} />
                {[0, 1, 2, 3].map((i) => (
                  <path key={i} d={`M ${b.x + 70 + i * 40} ${b.y + 30 + i * 40} l 120 60`} stroke="#5ec4ff" strokeWidth={2} strokeDasharray="14 16" opacity={0.5} style={{ animation: `lc-wave ${4 + i}s linear infinite` }} />
                ))}
              </g>
            )}
            <polygon points={pts(ring.map((q) => ({ x: q.x, y: q.y + 16 })))} fill="#0b0f17" />
            <polygon points={pts(ring)} fill="url(#lc-asphalt)" stroke="#9ca3af" strokeWidth={3} />
            {/* street lanes between the blocks */}
            {Array.from({ length: pl.cols - 1 }, (_, i) => {
              const a1 = iso(pl.c0 + i + 1, pl.r0), b1 = iso(pl.c0 + i + 1, pl.r0 + pl.rows);
              return <line key={"lc" + i} x1={a1.x} y1={a1.y} x2={b1.x} y2={b1.y} stroke="#facc15" strokeWidth={2.5} strokeDasharray="18 16" opacity={0.75} />;
            })}
            {Array.from({ length: pl.rows - 1 }, (_, i) => {
              const a1 = iso(pl.c0, pl.r0 + i + 1), b1 = iso(pl.c0 + pl.cols, pl.r0 + i + 1);
              return <line key={"lr" + i} x1={a1.x} y1={a1.y} x2={b1.x} y2={b1.y} stroke="#facc15" strokeWidth={2.5} strokeDasharray="18 16" opacity={0.75} />;
            })}
            <path d={path} fill="none" stroke="#1f2328" strokeWidth={16} />
            <path d={path} fill="none" stroke="#f8fafc" strokeWidth={2} strokeDasharray="16 14" opacity={0.7} />
            {/* crews walking the district road and the streets between the buildings */}
            {Array.from({ length: crew }, (_, i) => (
              <Walker key={i} seed={i * 13 + pl.c0 * 5 + 1} kind={i % 3 === 2 ? "carry" : "walk"} scale={1.15} speed={18 + (i % 4) * 3} closed route={i % 2 ? ring : [...ring].reverse()} />
            ))}
            {Array.from({ length: pl.cols - 1 }, (_, i) => (
              <Walker key={"c" + i} seed={i * 31 + pl.r0 * 3 + 7} scale={1.1} speed={15} route={[iso(pl.c0 + i + 1, pl.r0), iso(pl.c0 + i + 1, pl.r0 + pl.rows)]} />
            ))}
            {Array.from({ length: pl.rows - 1 }, (_, i) => (
              <Walker key={"r" + i} seed={i * 17 + pl.c0 * 3 + 11} kind={i % 2 ? "carry" : "walk"} scale={1.1} speed={14} route={[iso(pl.c0, pl.r0 + i + 1), iso(pl.c0 + pl.cols, pl.r0 + i + 1)]} />
            ))}

          </g>
        );
      })}

      {(["body", "label"] as const).map((part) =>
        order.map((q) => <Building key={part + q.p.name} {...q} part={part} maxReports={maxReports} night={night} spot={spotlight === q.p.name} onOpen={onOpen} />)
      )}

      {plates.map((pl) => {
        const c = iso(pl.c0 + pl.cols, pl.r0 + pl.rows);
        const w = pl.label.length * 24 + 50;
        return (
          <g key={"n" + pl.label} transform={`translate(${c.x} ${c.y + 64})`}>
            <rect x={-w / 2} y={-34} width={w} height={48} rx={24} fill="#0b1220" opacity={0.85} />
            <text textAnchor="middle" y={2} fontSize={30} fontWeight={900} letterSpacing={6} fill="#f36f24">
              {pl.label}
            </text>
          </g>
        );
      })}

      {bubbles.map((b) => {
        const q = where.get(b.event.project);
        if (!q) return null;
        const t = iso(q.c, q.r);
        const floors = 2 + Math.round((10 * q.p.reportsThisMonth) / Math.max(30, maxReports));
        void floors;
        return <BubbleView key={b.key} b={b} at={{ x: t.x, y: labelY(q.p, maxReports, q.c, q.r) - 40 }} />;
      })}
    </svg>
  );
}

export default memo(CityScene);
