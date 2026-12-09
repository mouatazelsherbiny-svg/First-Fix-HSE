"use client";

/**
 * Inside a project's site office (opened by zooming into a building on the
 * live city). Staff work at their laptops, someone presents at the
 * whiteboard, a colleague walks past with a coffee, and the wall TV shows the
 * project's numbers. The project's latest reports pop up over the desks.
 * No personal names: the screen faces the corridor.
 */

import { useEffect, useState } from "react";
import type { LiveEvent, LiveProject } from "@/lib/useLiveCity";
import { Walker, WORKER_CSS } from "@/components/live/Workers";

const SKIN = ["#c68642", "#8d5524", "#e0ac69", "#a0663c", "#f1c27d", "#7a4a2a"];
const SHIRT = ["#f8fafc", "#93c5fd", "#1e3a8a", "#334155", "#c4b5fd", "#fca5a5"];
const HAIR = ["#1f1a17", "#3b2a20", "#111111", "#5a3825", "#1f1a17", "#6b7280"];

const IDLE = ["Reviewing the daily report…", "Checking permits…", "Updating the KPI sheet…", "Planning tomorrow's inspection…", "Toolbox talk notes…"];
const ICON: Record<LiveEvent["kind"], string> = { checklist: "✔", observation: "👁", good: "★", permit: "📄", lsr: "⚠", incident: "✚", closed: "✔" };
const TONE: Record<LiveEvent["tone"], string> = { good: "#22c55e", info: "#38bdf8", warn: "#f59e0b", alert: "#ef4444" };

const CSS = `
  @keyframes of-type { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
  .of-handA { animation: of-type .32s ease-in-out infinite }
  .of-handB { animation: of-type .32s ease-in-out infinite; animation-delay: -.16s }
  @keyframes of-head { 0%,70%,100% { transform: rotate(0) } 78%,92% { transform: rotate(-6deg) } }
  .of-head { transform-box: fill-box; transform-origin: 50% 100%; animation: of-head 9s ease-in-out infinite }
  @keyframes of-blink { 0%,94%,100% { transform: scaleY(1) } 97% { transform: scaleY(.1) } }
  .of-eye { transform-box: fill-box; transform-origin: center; animation: of-blink 4.5s infinite }
  @keyframes of-glow { 0%,100% { opacity: .08 } 50% { opacity: .16 } }
  .of-glow { animation: of-glow 2.6s ease-in-out infinite }
  @keyframes of-steam { 0% { opacity: 0; transform: translateY(0) } 30% { opacity: .7 } 100% { opacity: 0; transform: translateY(-22px) } }
  .of-steam { animation: of-steam 3s ease-out infinite }
  @keyframes of-point { 0%,100% { transform: rotate(-70deg) } 50% { transform: rotate(-95deg) } }
  .of-point { transform-box: view-box; animation: of-point 2.4s ease-in-out infinite }
  @keyframes of-pop { 0% { opacity: 0; transform: translateY(20px) scale(.7) } 10% { opacity: 1; transform: translateY(0) scale(1.05) } 16% { transform: scale(1) } 85% { opacity: 1 } 100% { opacity: 0; transform: translateY(-20px) } }
  .of-pop { animation: of-pop 4.6s ease-out forwards }
  @keyframes of-crane { from { transform: rotate(-14deg) } to { transform: rotate(14deg) } }
  @keyframes of-lamp { 0%,100% { opacity: .16 } 50% { opacity: .22 } }
`;

/** One employee at a desk, facing the room, typing on a laptop. Desk top at y = 0. */
function Desk({ x, y, s, seed }: { x: number; y: number; s: number; seed: number }) {
  const skin = SKIN[seed % SKIN.length];
  const shirt = SHIRT[(seed * 3) % SHIRT.length];
  const hair = HAIR[(seed * 5) % HAIR.length];
  const d = { animationDelay: `-${(seed % 7) * 0.9}s` };
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* chair back */}
      <rect x={-48} y={-150} width={96} height={120} rx={18} fill="#1f2937" />
      {/* body */}
      <rect x={-40} y={-98} width={80} height={100} rx={26} fill={shirt} />
      <path d="M -12 -98 L 0 -78 L 12 -98 Z" fill="#e5e7eb" />
      <rect x={-2} y={-84} width={4} height={30} fill="#f36f24" />
      {/* lanyard badge */}
      <path d="M -14 -96 L 0 -60 L 14 -96" stroke="#f36f24" strokeWidth={2.5} fill="none" />
      <rect x={-8} y={-62} width={16} height={20} rx={2} fill="#fff" />
      {/* head */}
      <g className="of-head" style={d}>
        <rect x={-9} y={-110} width={18} height={14} fill={skin} />
        <ellipse cx={0} cy={-132} rx={23} ry={26} fill={skin} />
        <path d={seed % 3 === 1 ? "M -25 -128 Q -26 -164 0 -162 Q 26 -164 25 -128 Q 22 -150 0 -150 Q -22 -150 -25 -128 Z" : "M -24 -134 Q -22 -162 0 -160 Q 22 -162 24 -134 Q 12 -148 -6 -146 Q -18 -145 -24 -134 Z"} fill={hair} />
        <ellipse className="of-eye" style={d} cx={-8} cy={-130} rx={2.6} ry={3.2} fill="#111" />
        <ellipse className="of-eye" style={d} cx={8} cy={-130} rx={2.6} ry={3.2} fill="#111" />
        <path d="M -6 -117 Q 0 -113 6 -117" stroke="#5b2b18" strokeWidth={2} fill="none" strokeLinecap="round" />
        {/* screen light on the face */}
        <ellipse className="of-glow" style={d} cx={0} cy={-124} rx={22} ry={18} fill="#7dd3fc" />
      </g>
      {/* arms reaching to the keyboard */}
      <g className="of-handA" style={d}>
        <rect x={-46} y={-80} width={16} height={74} rx={8} fill={shirt} transform="rotate(14 -38 -80)" />
        <circle cx={-26} cy={-6} r={8} fill={skin} />
      </g>
      <g className="of-handB" style={d}>
        <rect x={30} y={-80} width={16} height={74} rx={8} fill={shirt} transform="rotate(-14 38 -80)" />
        <circle cx={26} cy={-6} r={8} fill={skin} />
      </g>
      {/* desk */}
      <rect x={-150} y={-6} width={300} height={16} rx={4} fill="#b7875a" />
      <rect x={-140} y={10} width={280} height={74} fill="#8b5e3c" />
      <rect x={-140} y={10} width={280} height={8} fill="#6f4a2f" />
      {/* laptop, seen from behind */}
      <path d="M -52 -62 L 52 -62 L 56 -4 L -56 -4 Z" fill="#cbd5e1" />
      <circle cx={0} cy={-34} r={9} fill="#f36f24" />
      <rect x={-62} y={-6} width={124} height={6} rx={2} fill="#94a3b8" />
      {/* mug with steam */}
      <g transform="translate(96 -6)">
        <rect x={-11} y={-26} width={22} height={26} rx={4} fill={seed % 2 ? "#f36f24" : "#ffffff"} />
        <path d="M 11 -20 q 9 0 9 7 q 0 7 -9 7" stroke={seed % 2 ? "#f36f24" : "#ffffff"} strokeWidth={4} fill="none" />
        <path className="of-steam" style={d} d="M -3 -30 q -5 -8 0 -16 q 5 -8 0 -16" stroke="#e2e8f0" strokeWidth={2.5} fill="none" />
      </g>
      {/* papers / hard hat on the desk */}
      {seed % 2 ? (
        <g transform="translate(-104 -6)">
          <path d="M -24 0 A 24 22 0 0 1 24 0 Z" fill="#facc15" />
          <rect x={-30} y={-4} width={60} height={5} rx={2} fill="#eab308" />
        </g>
      ) : (
        <g transform="translate(-104 -6)">
          <rect x={-26} y={-6} width={50} height={6} fill="#f8fafc" />
          <rect x={-22} y={-11} width={46} height={5} fill="#e2e8f0" />
        </g>
      )}
    </g>
  );
}

/** Standing presenter pointing at the whiteboard. Feet at (0, 0). */
function Presenter({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={34} ry={8} fill="#000" opacity={0.25} />
      <rect x={-18} y={-100} width={15} height={100} rx={6} fill="#1e293b" />
      <rect x={3} y={-100} width={15} height={100} rx={6} fill="#1e293b" />
      <rect x={-30} y={-190} width={60} height={96} rx={20} fill="#16a34a" />
      <rect x={-30} y={-160} width={60} height={6} fill="#e5e7eb" />
      <rect x={-30} y={-140} width={60} height={6} fill="#e5e7eb" />
      <rect x={-44} y={-186} width={14} height={70} rx={7} fill="#16a34a" />
      <g className="of-point" style={{ transformOrigin: "24px -182px" }}>
        <rect x={18} y={-186} width={14} height={78} rx={7} fill="#16a34a" />
        <circle cx={25} cy={-104} r={7} fill="#c68642" />
        <rect x={22} y={-104} width={4} height={40} fill="#334155" />
      </g>
      <ellipse cx={0} cy={-214} rx={21} ry={24} fill="#c68642" />
      <path d="M -23 -216 A 23 24 0 0 1 23 -216 Z" fill="#ffffff" />
      <rect x={-27} y={-218} width={54} height={6} rx={3} fill="#ffffff" />
    </g>
  );
}

function Clock({ x, y, now }: { x: number; y: number; now: Date }) {
  const k = new Date(now.getTime() + 3 * 3_600_000);
  const h = (k.getUTCHours() % 12) + k.getUTCMinutes() / 60;
  const m = k.getUTCMinutes() + k.getUTCSeconds() / 60;
  const sec = k.getUTCSeconds();
  const hand = (deg: number, len: number, w: number, c: string) => (
    <line x1={0} y1={0} x2={len * Math.sin((deg * Math.PI) / 180)} y2={-len * Math.cos((deg * Math.PI) / 180)} stroke={c} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={46} fill="#fff" stroke="#1f2937" strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={0} y1={-36} x2={0} y2={-30} stroke="#334155" strokeWidth={3} transform={`rotate(${i * 30})`} />
      ))}
      {hand(h * 30, 20, 5, "#111")}
      {hand(m * 6, 30, 3.5, "#111")}
      {hand(sec * 6, 34, 1.5, "#f36f24")}
      <circle r={3.5} fill="#f36f24" />
    </g>
  );
}

export default function OfficeScene({ project, events, night, now }: { project: LiveProject; events: LiveEvent[]; night: boolean; now: Date }) {
  // Every few seconds one of the desks reports something: the project's own latest reports first.
  const [pop, setPop] = useState<{ desk: number; e: LiveEvent | null; text: string; key: number } | null>(null);
  useEffect(() => {
    let i = 0;
    const tick = () => {
      const e = events.length ? events[i % Math.min(events.length, 8)] : null;
      setPop({ desk: (i * 2 + 1) % 6, e, text: e ? `${ICON[e.kind]} ${e.title}${e.detail ? " — " + e.detail : ""}` : IDLE[i % IDLE.length], key: Date.now() });
      i++;
    };
    tick();
    const t = setInterval(tick, 5000);
    return () => clearInterval(t);
  }, [events]);

  const desks = [
    { x: 420, y: 640, s: 0.72 },
    { x: 800, y: 640, s: 0.72 },
    { x: 1180, y: 640, s: 0.72 },
    { x: 330, y: 820, s: 1 },
    { x: 800, y: 820, s: 1 },
    { x: 1270, y: 820, s: 1 },
  ];
  const seed = Array.from(project.name).reduce((a, c) => a + c.charCodeAt(0), 0);
  const skyTop = night ? "#0b1020" : "#5aa9e6";
  const skyBottom = night ? "#1e2a4a" : "#cfe8f7";
  // The wall TV shows the report the desks are talking about, else the newest one.
  const shown = pop?.e ?? events[0];
  const latest = shown ? `${shown.title}${shown.detail ? " · " + shown.detail : ""}` : "";

  const popText = pop ? (pop.text.length > 46 ? pop.text.slice(0, 45) + "…" : pop.text) : "";
  const popDesk = pop ? desks[pop.desk] : null;

  return (
    <svg viewBox="0 0 1600 960" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
      <style>{CSS + WORKER_CSS}</style>
      <defs>
        <linearGradient id="of-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBottom} />
        </linearGradient>
        <linearGradient id="of-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a5a3e" />
          <stop offset="1" stopColor="#a47b55" />
        </linearGradient>
        <radialGradient id="of-cone" cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#fff7d6" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff7d6" stopOpacity="0" />
        </radialGradient>
        <clipPath id="of-tv">
          <rect x={612} y={112} width={376} height={206} rx={6} />
        </clipPath>
      </defs>

      {/* walls, skirting and floor */}
      <rect x={0} y={0} width={1600} height={540} fill={night ? "#c9c3b8" : "#ece6dc"} />
      <rect x={0} y={0} width={1600} height={26} fill="#d7d0c4" />
      <polygon points="0,540 1600,540 1600,960 0,960" fill="url(#of-floor)" />
      {Array.from({ length: 17 }, (_, i) => {
        const x = i * 100;
        return <line key={i} x1={800 + (x - 800) * 0.55} y1={540} x2={x + (x - 800) * 0.35} y2={960} stroke="#6b4b31" strokeWidth={2} opacity={0.45} />;
      })}
      {[600, 680, 780, 900].map((y) => (
        <line key={y} x1={0} y1={y} x2={1600} y2={y} stroke="#6b4b31" strokeWidth={1.5} opacity={0.3} />
      ))}
      <rect x={0} y={528} width={1600} height={14} fill="#5b4330" />

      {/* window with the site outside */}
      <g>
        <rect x={60} y={80} width={480} height={260} fill="url(#of-sky)" />
        {night && [[110, 110], [210, 150], [330, 100], [460, 130], [150, 200]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.6} fill="#fff" />)}
        <path d="M 60 340 L 60 260 L 110 260 L 110 220 L 160 220 L 160 280 L 220 280 L 220 200 L 290 200 L 290 250 L 360 250 L 360 230 L 420 230 L 420 270 L 480 270 L 480 240 L 540 240 L 540 340 Z" fill={night ? "#111827" : "#64748b"} opacity={0.85} />
        {night && [[120, 240], [130, 270], [240, 220], [250, 260], [300, 270], [380, 260], [440, 290], [500, 260]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={8} height={8} fill="#fcd34d" />)}
        {/* tower crane working outside */}
        <line x1={420} y1={230} x2={420} y2={120} stroke="#f59e0b" strokeWidth={5} />
        <g style={{ transformOrigin: "420px 120px", animation: "of-crane 9s ease-in-out infinite alternate" }}>
          <line x1={370} y1={120} x2={530} y2={120} stroke="#f59e0b" strokeWidth={5} />
          <line x1={500} y1={120} x2={500} y2={175} stroke="#cbd5e1" strokeWidth={1.5} />
          <rect x={490} y={175} width={22} height={12} fill="#f36f24" />
        </g>
        <rect x={60} y={80} width={480} height={260} fill="none" stroke="#e5e7eb" strokeWidth={12} />
        <line x1={300} y1={80} x2={300} y2={340} stroke="#e5e7eb" strokeWidth={8} />
        <rect x={50} y={340} width={500} height={14} fill="#d1d5db" />
        {/* blinds */}
        {Array.from({ length: 5 }, (_, i) => (
          <rect key={i} x={66} y={86 + i * 9} width={468} height={5} fill="#f8fafc" opacity={0.75} />
        ))}
      </g>

      {/* wall TV with the project's numbers */}
      <g>
        <rect x={600} y={100} width={400} height={230} rx={12} fill="#0f172a" stroke="#111" strokeWidth={6} />
        <g clipPath="url(#of-tv)">
          <rect x={612} y={112} width={376} height={206} fill="#0b1324" />
          <rect x={612} y={112} width={376} height={40} fill="#f36f24" />
          <text x={628} y={140} fontSize={22} fontWeight={900} fill="#fff">
            {project.name.length > 22 ? project.name.slice(0, 21) + "…" : project.name}
          </text>
          <text x={972} y={140} textAnchor="end" fontSize={14} fontWeight={800} fill="#fff" opacity={0.9}>
            HSE · LIVE
          </text>
          {[
            ["Reports / month", project.reportsThisMonth, "#38bdf8"],
            ["Today", project.reportsToday, "#22c55e"],
            ["Days safe", project.daysSafe ?? "—", "#a3e635"],
            ["Open obs.", project.openObservations, project.openObservations ? "#f59e0b" : "#94a3b8"],
          ].map(([label, n, c], i) => (
            <g key={label as string} transform={`translate(${628 + i * 90} 172)`}>
              <rect width={82} height={84} rx={8} fill="#111c33" />
              <text x={41} y={46} textAnchor="middle" fontSize={34} fontWeight={900} fill={c as string}>
                {n as number}
              </text>
              <text x={41} y={70} textAnchor="middle" fontSize={11} fill="#cbd5e1">
                {label as string}
              </text>
            </g>
          ))}
          {latest && (
            <text x={628} y={296} fontSize={15} fill="#e2e8f0">
              ● {latest.length > 44 ? latest.slice(0, 43) + "…" : latest}
            </text>
          )}
        </g>
        <rect x={790} y={330} width={20} height={14} fill="#111" />
      </g>

      {/* whiteboard */}
      <g>
        <rect x={1060} y={100} width={380} height={230} rx={6} fill="#f8fafc" stroke="#94a3b8" strokeWidth={8} />
        <text x={1085} y={150} fontSize={30} fontWeight={900} fill="#dc2626" fontStyle="italic">
          SAFETY FIRST
        </text>
        <text x={1085} y={185} fontSize={18} fill="#1d4ed8" fontStyle="italic">
          ✔ PTW before work
        </text>
        <text x={1085} y={212} fontSize={18} fill="#1d4ed8" fontStyle="italic">
          ✔ 100% harness at height
        </text>
        <text x={1085} y={239} fontSize={18} fill="#1d4ed8" fontStyle="italic">
          ✔ Toolbox talk daily
        </text>
        {[40, 62, 50, 80, 72].map((h, i) => (
          <rect key={i} x={1320 + i * 20} y={300 - h} width={14} height={h} fill={i === 4 ? "#f36f24" : "#16a34a"} />
        ))}
        <line x1={1312} y1={300} x2={1424} y2={300} stroke="#334155" strokeWidth={2} />
        <rect x={1060} y={330} width={380} height={10} fill="#94a3b8" />
      </g>
      <Clock x={1520} y={140} now={now} />

      {/* plant and water cooler */}
      <g transform="translate(1530 540)">
        <rect x={-30} y={-60} width={60} height={60} rx={6} fill="#78350f" />
        {[-40, -15, 10, 35].map((a, i) => (
          <ellipse key={i} cx={Math.sin((a * Math.PI) / 180) * 30} cy={-100 - (i % 2) * 20} rx={14} ry={46} fill={i % 2 ? "#15803d" : "#16a34a"} transform={`rotate(${a} 0 -60)`} />
        ))}
      </g>
      <g transform="translate(60 540)">
        <rect x={-26} y={-120} width={52} height={120} rx={6} fill="#e5e7eb" />
        <rect x={-20} y={-190} width={40} height={70} rx={14} fill="#7dd3fc" opacity={0.8} />
        <rect x={-6} y={-90} width={12} height={10} fill="#3b82f6" />
      </g>

      {/* ceiling lamps */}
      {[400, 800, 1200].map((x) => (
        <g key={x}>
          <line x1={x} y1={0} x2={x} y2={40} stroke="#334155" strokeWidth={3} />
          <path d={`M ${x - 46} 64 L ${x - 26} 40 L ${x + 26} 40 L ${x + 46} 64 Z`} fill="#1f2937" />
          <polygon points={`${x - 46},64 ${x + 46},64 ${x + 220},960 ${x - 220},960`} fill="url(#of-cone)" style={{ animation: "of-lamp 5s ease-in-out infinite" }} />
        </g>
      ))}

      {/* presenter at the whiteboard */}
      <Presenter x={1010} y={560} s={0.95} />

      {/* back row of desks */}
      {desks.slice(0, 3).map((d, i) => (
        <Desk key={i} {...d} seed={seed + i * 7} />
      ))}

      {/* colleague walking with a coffee between the rows */}
      <Walker seed={seed} kind="office" scale={4.4} speed={70} route={[{ x: 120, y: 712 }, { x: 1480, y: 712 }]} />

      {/* front row */}
      {desks.slice(3).map((d, i) => (
        <Desk key={i + 3} {...d} seed={seed + (i + 3) * 7} />
      ))}

      {/* a desk reports something */}
      {pop && popDesk && (
        <g key={pop.key} transform={`translate(${popDesk.x} ${popDesk.y - 200 * popDesk.s})`}>
          <g className="of-pop">
            <rect x={-(popText.length * 7.6 + 40) / 2} y={-44} width={popText.length * 7.6 + 40} height={50} rx={25} fill="#0b1220" stroke={pop.e ? TONE[pop.e.tone] : "#94a3b8"} strokeWidth={3} />
            <text textAnchor="middle" y={-12} fontSize={18} fontWeight={700} fill="#fff">
              {popText}
            </text>
            <polygon points="-10,6 10,6 0,20" fill={pop.e ? TONE[pop.e.tone] : "#94a3b8"} />
          </g>
        </g>
      )}
    </svg>
  );
}
