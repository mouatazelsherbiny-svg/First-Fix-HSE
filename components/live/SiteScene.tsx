"use client";

/**
 * Inside a project on the live screen: its construction site. A building
 * goes up behind scaffolding, the tower crane moves a load guided by a
 * banksman, a mixer truck turns its drum and the crew works in full PPE.
 * The site board shows the project's totals: observations, good practices,
 * incidents, total safe man-hours and safety manpower. The project's latest
 * reports pop up over the crew. No personal names: the screen faces the corridor.
 */

import { useEffect, useState } from "react";
import type { LiveEvent, LiveProject } from "@/lib/useLiveCity";
import { SiteWalker, SiteWorker, SITE_PEOPLE_CSS } from "@/components/live/SitePeople";
import { FitPill } from "@/components/live/FitPill";

const ICON: Record<LiveEvent["kind"], string> = { checklist: "✔", observation: "👁", good: "★", permit: "📄", lsr: "⚠", incident: "✚", closed: "✔" };
const TONE: Record<LiveEvent["tone"], string> = { good: "#22c55e", info: "#38bdf8", warn: "#f59e0b", alert: "#ef4444" };
const IDLE = ["Toolbox talk done ✔", "PTW checked before work", "Harness inspected ✔", "Barricades in place", "Housekeeping round"];

const CSS = `
  @keyframes ss-trolley { 0%,100% { transform: translateX(0) } 45%,55% { transform: translateX(380px) } }
  @keyframes ss-hook { 0%,10%,90%,100% { transform: translateY(0) } 40%,60% { transform: translateY(150px) } }
  @keyframes ss-cable { 0%,10%,90%,100% { transform: scaleY(1) } 40%,60% { transform: scaleY(2.5) } }
  @keyframes ss-cloud { from { transform: translateX(-300px) } to { transform: translateX(1900px) } }
  @keyframes ss-drum { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -80 } }
  @keyframes ss-blink { 0%,100% { opacity: 1 } 50% { opacity: .2 } }
  @keyframes ss-pop { 0% { opacity: 0; transform: translateY(20px) scale(.7) } 10% { opacity: 1; transform: translateY(0) scale(1.05) } 16% { transform: scale(1) } 85% { opacity: 1 } 100% { opacity: 0; transform: translateY(-20px) } }
  .ss-pop { animation: ss-pop 4.6s ease-out forwards }
`;

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return n.toLocaleString("en-US");
}

function SiteBoard({ project }: { project: LiveProject }) {
  const t = project.totals;
  const v = (n: number | undefined) => (n === undefined ? "…" : fmtNum(n));
  const man: [string, string, string][] = [
    ["Staff", project.manpower.staff ? fmtNum(project.manpower.staff) : "—", "#e2e8f0"],
    ["Supplier", "—", "#64748b"],
    ["HSE Team", project.manpower.hse ? fmtNum(project.manpower.hse) : "—", "#22c55e"],
  ];
  const sum: [string, string, string][] = [
    ["Safe Man-Hours", v(t?.safeHours), "#f36f24"],
    ["Observations", v(t?.observations), "#0ea5e9"],
    ["Good Practice", v(t?.goodPractices), "#16a34a"],
    ["Incidents", v(t?.incidents), "#dc2626"],
    ["Injuries", v(t?.injuries), "#ef4444"],
    ["LSR", v(t?.lsr), "#fb923c"],
    ["Permits", v(t?.permits), "#a78bfa"],
    ["Reports / month", fmtNum(project.reportsThisMonth), "#38bdf8"],
  ];
  const tile = (label: string, value: string, color: string, x: number, y: number, w: number, h: number, big: number) => (
    <g key={label} transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={9} fill="#111c33" opacity={0.78} />
      <rect width={w} height={5} rx={2.5} fill={color} />
      <text x={w / 2} y={h * 0.56} textAnchor="middle" fontSize={big} fontWeight={900} fill="#fff">
        {value}
      </text>
      <text x={w / 2} y={h - 13} textAnchor="middle" fontSize={15} fontWeight={700} fill="#cbd5e1">
        {label}
      </text>
    </g>
  );
  return (
    <g>
      {/* posts */}
      <rect x={90} y={560} width={16} height={110} fill="#6b7280" />
      <rect x={524} y={560} width={16} height={110} fill="#6b7280" />
      {/* the board lets the site behind it show through a little */}
      <rect x={28} y={30} width={574} height={540} rx={10} fill="#0f172a" fillOpacity={0.62} stroke="#e5e7eb" strokeWidth={6} />
      <rect x={31} y={33} width={568} height={60} rx={6} fill="#f36f24" />
      <text x={50} y={72} fontSize={30} fontWeight={900} fill="#fff">
        {project.name.length > 20 ? project.name.slice(0, 19) + "…" : project.name}
      </text>
      <text x={584} y={72} textAnchor="end" fontSize={15} fontWeight={800} fill="#fff" opacity={0.9}>
        SITE SAFETY BOARD
      </text>
      <text x={48} y={122} fontSize={15} fontWeight={900} letterSpacing={3} fill="#f36f24">
        MANPOWER
      </text>
      {man.map(([l, val, c], i) => tile(l, val, c, 46 + i * 182, 132, 172, 96, 42))}
      <text x={48} y={262} fontSize={15} fontWeight={900} letterSpacing={3} fill="#f36f24">
        PROJECT SUMMARY
      </text>
      {sum.map(([l, val, c], i) => tile(l, val, c, 46 + (i % 4) * 136, 272 + Math.floor(i / 4) * 118, 128, 108, 32))}
      <text x={315} y={530} textAnchor="middle" fontSize={15} fill="#94a3b8">
        {project.daysSafe !== null ? `${project.daysSafe} days since last recordable` : "No recordable injury on record"} · totals to date
      </text>
    </g>
  );
}

export default function SiteScene({ project, events, night }: { project: LiveProject; events: LiveEvent[]; night: boolean }) {
  const [pop, setPop] = useState<{ at: number; e: LiveEvent | null; text: string; key: number } | null>(null);
  useEffect(() => {
    let i = 0;
    const tick = () => {
      const e = events.length ? events[i % Math.min(events.length, 8)] : null;
      setPop({ at: i % SPOTS.length, e, text: e ? `${ICON[e.kind]} ${e.title}${e.detail ? " — " + e.detail : ""}` : IDLE[i % IDLE.length], key: Date.now() });
      i++;
    };
    tick();
    const t = setInterval(tick, 5000);
    return () => clearInterval(t);
  }, [events]);

  const seed = Array.from(project.name).reduce((a, c) => a + c.charCodeAt(0), 0);
  const floors = 6;
  const FL = 76;
  const G = 660; // ground line
  const bx0 = 620;
  const bx1 = 1010;
  const popText = pop ? (pop.text.length > 46 ? pop.text.slice(0, 45) + "…" : pop.text) : "";
  const spot = pop ? SPOTS[pop.at] : null;

  return (
    <svg viewBox="0 0 1600 960" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
      <style>{CSS + SITE_PEOPLE_CSS}</style>
      <defs>
        <linearGradient id="ss-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? "#060b1a" : "#3d8fd6"} />
          <stop offset="1" stopColor={night ? "#1b2747" : "#cfe8f7"} />
        </linearGradient>
        <linearGradient id="ss-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? "#5b4a36" : "#c9a66b"} />
          <stop offset="1" stopColor={night ? "#3d3124" : "#9b7a4a"} />
        </linearGradient>
        <linearGradient id="ss-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#1e40af" />
        </linearGradient>
        <radialGradient id="ss-flood" cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#fff7c2" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff7c2" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* sky, sun / moon, clouds, distant city */}
      <rect width={1600} height={G} fill="url(#ss-sky)" />
      {night ? <circle cx={1450} cy={110} r={36} fill="#f1f5f9" /> : <circle cx={1450} cy={110} r={46} fill="#fde68a" style={{ filter: "drop-shadow(0 0 30px #fde68a)" }} />}
      {!night &&
        [0, 1, 2].map((i) => (
          <g key={i} style={{ animation: `ss-cloud ${120 + i * 40}s linear infinite`, animationDelay: `-${i * 50}s` }}>
            <ellipse cx={0} cy={80 + i * 50} rx={70} ry={20} fill="#fff" opacity={0.8} />
            <ellipse cx={40} cy={70 + i * 50} rx={50} ry={22} fill="#fff" opacity={0.8} />
          </g>
        ))}
      <path d="M 0 600 L 0 520 L 70 520 L 70 480 L 140 480 L 140 540 L 230 540 L 230 470 L 290 470 L 290 560 L 1100 560 L 1100 500 L 1180 500 L 1180 450 L 1240 450 L 1240 530 L 1380 530 L 1380 490 L 1460 490 L 1460 540 L 1600 540 L 1600 600 Z" fill={night ? "#111827" : "#94a3b8"} opacity={0.6} />

      {/* site hoarding with First Fix stripes */}
      <rect x={0} y={600} width={1600} height={60} fill="#e5e7eb" />
      {Array.from({ length: 40 }, (_, i) => (
        <rect key={i} x={i * 40} y={622} width={20} height={14} fill="#f36f24" />
      ))}

      {/* ground, tyre tracks */}
      <rect y={G} width={1600} height={300} fill="url(#ss-ground)" />
      {[700, 740, 790].map((y, i) => (
        <path key={y} d={`M 0 ${y} Q 800 ${y + 20 - i * 10} 1600 ${y}`} stroke="#00000018" strokeWidth={8} fill="none" />
      ))}

      {/* building under construction: frame, glass on the lower floors, edge protection, rebar */}
      <g>
        {Array.from({ length: floors }, (_, f) => {
          const y = G - (f + 1) * FL;
          return (
            <g key={f}>
              {f < 2 && <rect x={bx0} y={y + 10} width={bx1 - bx0} height={FL - 10} fill="url(#ss-glass)" opacity={0.85} />}
              {f >= 2 && <rect x={bx0} y={y + 10} width={bx1 - bx0} height={FL - 10} fill="#475569" opacity={0.55} />}
              {night && f < 3 && <rect x={bx0 + 20} y={y + 20} width={bx1 - bx0 - 40} height={FL - 30} fill="#fcd34d" opacity={0.35} />}
              <rect x={bx0 - 10} y={y} width={bx1 - bx0 + 20} height={12} fill="#b6bcc4" />
              {/* yellow / black edge protection */}
              <line x1={bx0 - 10} y1={y - 24} x2={bx1 + 10} y2={y - 24} stroke="#facc15" strokeWidth={4} strokeDasharray="16 12" />
            </g>
          );
        })}
        {Array.from({ length: 5 }, (_, i) => (
          <rect key={i} x={bx0 + i * ((bx1 - bx0 - 16) / 4)} y={G - floors * FL} width={16} height={floors * FL} fill="#9aa1ab" />
        ))}
        {Array.from({ length: 14 }, (_, i) => (
          <line key={i} x1={bx0 + 10 + i * 28} y1={G - floors * FL} x2={bx0 + 10 + i * 28} y2={G - floors * FL - 26} stroke="#7c2d12" strokeWidth={2.5} />
        ))}
        {/* safety net on the top floor */}
        <rect x={bx0 - 10} y={G - floors * FL + 12} width={bx1 - bx0 + 20} height={FL - 12} fill="none" stroke="#16a34a" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.8} />
      </g>

      {/* scaffold with planks, toe boards, bracing and a ladder */}
      <g>
        {[1018, 1110].map((x) => (
          <rect key={x} x={x} y={G - 5 * FL - 40} width={7} height={5 * FL + 40} fill="#9ca3af" />
        ))}
        {Array.from({ length: 5 }, (_, f) => {
          const y = G - (f + 1) * FL;
          return (
            <g key={f}>
              <rect x={1012} y={y} width={110} height={8} fill="#b45309" />
              <rect x={1012} y={y - 8} width={110} height={5} fill="#facc15" />
              <line x1={1018} y1={y - 38} x2={1117} y2={y - 38} stroke="#9ca3af" strokeWidth={4} />
              <line x1={1021} y1={y + FL} x2={1114} y2={y + 8} stroke="#9ca3af" strokeWidth={3} />
            </g>
          );
        })}
        <g>
          <line x1={1132} y1={G} x2={1132} y2={G - 2 * FL} stroke="#a16207" strokeWidth={4} />
          <line x1={1150} y1={G} x2={1150} y2={G - 2 * FL} stroke="#a16207" strokeWidth={4} />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1={1132} y1={G - 10 - i * 18} x2={1150} y2={G - 10 - i * 18} stroke="#a16207" strokeWidth={3} />
          ))}
        </g>
        {/* green tag: scaffold inspected */}
        <rect x={1100} y={G - 34} width={20} height={26} rx={3} fill="#16a34a" />
      </g>

      {/* tower crane: mast, cab, jib with trolley and load, counter-jib */}
      <g>
        <rect x={1300} y={G - 20} width={70} height={20} fill="#6b7280" />
        <g>
          <line x1={1312} y1={G - 20} x2={1312} y2={96} stroke="#f59e0b" strokeWidth={6} />
          <line x1={1358} y1={G - 20} x2={1358} y2={96} stroke="#f59e0b" strokeWidth={6} />
          {Array.from({ length: 13 }, (_, i) => (
            <line key={i} x1={1312} y1={G - 20 - i * 42} x2={1358} y2={G - 62 - i * 42} stroke="#f59e0b" strokeWidth={3} />
          ))}
        </g>
        <rect x={1300} y={80} width={60} height={34} rx={4} fill="#f59e0b" />
        <rect x={1338} y={86} width={18} height={16} fill="#7dd3fc" />
        <line x1={1335} y1={80} x2={1335} y2={20} stroke="#f59e0b" strokeWidth={6} />
        <line x1={1335} y1={20} x2={700} y2={76} stroke="#9ca3af" strokeWidth={2} />
        <line x1={1335} y1={20} x2={1560} y2={72} stroke="#9ca3af" strokeWidth={2} />
        <rect x={690} y={70} width={660} height={14} fill="#f59e0b" />
        {Array.from({ length: 22 }, (_, i) => (
          <line key={i} x1={694 + i * 30} y1={84} x2={709 + i * 30} y2={70} stroke="#b45309" strokeWidth={2} />
        ))}
        <rect x={1350} y={68} width={220} height={14} fill="#f59e0b" />
        <rect x={1500} y={82} width={60} height={46} fill="#6b7280" />
        <circle cx={700} cy={66} r={5} fill="#ef4444" style={{ animation: "ss-blink 1.2s infinite" }} />
        {/* trolley, cable and load (pipes with tag lines) */}
        <g style={{ animation: "ss-trolley 26s ease-in-out infinite" }}>
          <rect x={746} y={84} width={30} height={12} fill="#374151" />
          <rect x={759} y={96} width={3} height={60} fill="#111" style={{ transformOrigin: "760px 96px", animation: "ss-cable 26s ease-in-out infinite" }} />
          <g style={{ animation: "ss-hook 26s ease-in-out infinite" }}>
            <path d="M 755 156 L 765 156 L 765 168 Q 765 176 757 174" stroke="#111" strokeWidth={4} fill="none" />
            <line x1={760} y1={172} x2={712} y2={208} stroke="#111" strokeWidth={2} />
            <line x1={760} y1={172} x2={808} y2={208} stroke="#111" strokeWidth={2} />
            {[0, 1, 2].map((i) => (
              <rect key={i} x={700} y={206 + i * 9} width={120} height={8} rx={4} fill={i === 1 ? "#64748b" : "#94a3b8"} />
            ))}
            <path d="M 704 232 Q 690 300 700 360" stroke="#f97316" strokeWidth={2} fill="none" />
          </g>
        </g>
        {night && <polygon points="1300,110 1240,110 1050,660 1500,660" fill="url(#ss-flood)" />}
      </g>

      {/* mixer truck with turning drum */}
      <g transform="translate(1140 800)">
        <rect x={0} y={-40} width={330} height={26} fill="#374151" />
        <path d="M 230 -40 L 230 -120 L 290 -120 L 330 -80 L 330 -40 Z" fill="#f36f24" />
        <path d="M 244 -112 L 284 -112 L 314 -82 L 244 -82 Z" fill="#7dd3fc" />
        <ellipse cx={110} cy={-96} rx={120} ry={58} fill="#e5e7eb" />
        <ellipse cx={110} cy={-96} rx={120} ry={58} fill="none" stroke="#f36f24" strokeWidth={14} strokeDasharray="24 56" style={{ animation: "ss-drum 1.6s linear infinite" }} />
        <rect x={-14} y={-118} width={24} height={44} rx={4} fill="#9ca3af" />
        {[40, 120, 280].map((x) => (
          <g key={x}>
            <circle cx={x} cy={-10} r={26} fill="#111" />
            <circle cx={x} cy={-10} r={11} fill="#9ca3af" />
          </g>
        ))}
        {/* wheel chocks and a cone */}
        <path d="M 296 16 L 316 16 L 306 2 Z" fill="#facc15" />
      </g>

      {/* pedestrian walkway, barricades and cones */}
      <rect x={0} y={842} width={1600} height={58} fill="#16a34a" opacity={0.35} />
      <line x1={0} y1={842} x2={1600} y2={842} stroke="#f8fafc" strokeWidth={4} strokeDasharray="30 18" />
      <line x1={0} y1={900} x2={1600} y2={900} stroke="#f8fafc" strokeWidth={4} strokeDasharray="30 18" />
      {[200, 600, 1000, 1400].map((x) => (
        <text key={x} x={x} y={880} textAnchor="middle" fontSize={22} fontWeight={900} fill="#f8fafc" opacity={0.8}>
          WALKWAY →
        </text>
      ))}
      {Array.from({ length: 9 }, (_, i) => {
        const x = 590 + i * 46;
        return (
          <g key={i}>
            <rect x={x} y={704} width={44} height={10} fill={i % 2 ? "#ef4444" : "#f8fafc"} />
            <rect x={x + 2} y={714} width={4} height={26} fill="#6b7280" />
          </g>
        );
      })}
      {[560, 1060].map((x) => (
        <g key={x}>
          <path d={`M ${x - 14} 742 L ${x + 14} 742 L ${x} 700 Z`} fill="#f97316" />
          <rect x={x - 8} y={718} width={16} height={6} fill="#f8fafc" />
        </g>
      ))}
      {/* soil pile for the shoveller */}
      <path d="M 230 812 Q 270 760 330 812 Z" fill="#8a6234" />

      <SiteBoard project={project} />

      {/* crew */}
      <g transform={`translate(1040 ${G - 3 * FL - 8}) scale(0.62)`}>
        <SiteWorker pose="height" seed={seed + 1} anchor={100} />
      </g>
      <g transform={`translate(870 ${G - FL}) scale(0.62)`}>
        <SiteWorker pose="drill" seed={seed + 2} />
      </g>
      <g transform="translate(1210 760) scale(0.78)">
        <SiteWorker pose="banksman" seed={seed + 3} />
      </g>
      <g transform="translate(330 812) scale(-0.8 0.8)">
        <SiteWorker pose="shovel" seed={seed + 4} />
      </g>
      <SiteWalker from={{ x: 640, y: 780 }} to={{ x: 1040, y: 780 }} seed={seed + 5} scale={0.74} speed={55} />
      <SiteWalker from={{ x: 120, y: 878 }} to={{ x: 1480, y: 878 }} seed={seed + 6} pose="carry" scale={0.85} speed={70} />
      <SiteWalker from={{ x: 1460, y: 944 }} to={{ x: 160, y: 944 }} seed={seed + 7} pose="inspect" hse scale={0.92} speed={42} />

      {/* a report pops up over the crew */}
      {pop && spot && (
        <g key={pop.key} transform={`translate(${spot.x} ${spot.y})`}>
          <g className="ss-pop">
            <FitPill height={54} fontSize={19} padX={22} y={-21} opacity={1} stroke={pop.e ? TONE[pop.e.tone] : "#94a3b8"} strokeWidth={3}>
              {popText}
            </FitPill>
            <polygon points="-10,6 10,6 0,20" fill={pop.e ? TONE[pop.e.tone] : "#94a3b8"} />
          </g>
        </g>
      )}
    </svg>
  );
}

/** Where report bubbles appear: over the crew members. */
const SPOTS = [
  { x: 1060, y: 300 },
  { x: 880, y: 440 },
  { x: 1220, y: 580 },
  { x: 300, y: 620 },
  { x: 840, y: 620 },
];
