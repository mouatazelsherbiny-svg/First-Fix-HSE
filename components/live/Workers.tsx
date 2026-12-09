"use client";

/**
 * Little site workers for the live city (CityScene): hard hat, hi-vis vest,
 * swinging arms and legs. They walk the district roads and the streets
 * between buildings, hammer on site and an HSE inspector paces with a
 * clipboard. Feet are at (0, 0) and every figure faces right; walkers flip
 * when their road turns back.
 */

type Pt = { x: number; y: number };

export const WORKER_CSS = `
  @keyframes lw-leg { 0%,100% { transform: rotate(28deg) } 50% { transform: rotate(-28deg) } }
  @keyframes lw-arm { 0%,100% { transform: rotate(-30deg) } 50% { transform: rotate(30deg) } }
  @keyframes lw-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.2px) } }
  @keyframes lw-hammer { 0%,55%,100% { transform: rotate(-120deg) } 70% { transform: rotate(10deg) } 80% { transform: rotate(-20deg) } }
  @keyframes lw-spark { 0%,62%,100% { opacity: 0; transform: scale(.4) } 72% { opacity: 1; transform: scale(1) } 85% { opacity: 0; transform: scale(1.4) } }
  @keyframes lw-look { 0%,40%,100% { transform: rotate(0) } 55%,85% { transform: rotate(-12deg) } }
  .lw-legA, .lw-legB, .lw-arm, .lw-hammer, .lw-head { transform-box: view-box }
  .lw-legA { animation: lw-leg .8s linear infinite }
  .lw-legB { animation: lw-leg .8s linear infinite reverse }
  .lw-arm { animation: lw-arm .8s linear infinite reverse }
  .lw-body { animation: lw-bob .4s ease-in-out infinite }
  .lw-hammer { animation: lw-hammer 1.3s ease-in infinite }
  .lw-spark { transform-box: fill-box; transform-origin: center; animation: lw-spark 1.3s linear infinite }
  .lw-head { animation: lw-look 6s ease-in-out infinite }
`;

const SKIN = ["#c68642", "#8d5524", "#e0ac69", "#a0663c", "#f1c27d"];
const VEST = ["#f97316", "#facc15", "#a3e635", "#f97316", "#fb923c"];
const SHIRT = ["#f8fafc", "#93c5fd", "#1e3a8a", "#fca5a5", "#c4b5fd"];
const HAT = ["#facc15", "#ffffff", "#f97316", "#38bdf8", "#facc15"];

export type WorkerKind = "walk" | "carry" | "hammer" | "inspector" | "stand" | "office";

/** One worker. `seed` picks colours and offsets the animation so the crew doesn't move in step. */
export function Worker({ seed, kind = "walk" }: { seed: number; kind?: WorkerKind }) {
  const skin = SKIN[seed % SKIN.length];
  const inspector = kind === "inspector";
  const office = kind === "office";
  const vest = inspector ? "#22c55e" : office ? SHIRT[(seed >> 1) % SHIRT.length] : VEST[(seed >> 1) % VEST.length];
  const hat = inspector ? "#ffffff" : office ? "#1f1a17" : HAT[(seed >> 2) % HAT.length];
  const moving = kind === "walk" || kind === "carry" || kind === "inspector" || office;
  const delay = { animationDelay: `-${(seed % 9) * 0.11}s` };
  const o = (x: number, y: number) => ({ transformOrigin: `${x}px ${y}px`, ...delay });

  return (
    <g>
      <ellipse cx={0} cy={0} rx={7} ry={2.4} fill="#000" opacity={0.35} />
      <g className={moving ? "lw-body" : undefined} style={delay}>
        {/* legs */}
        <rect x={-3.6} y={-11} width={3.3} height={11} rx={1.2} fill="#1e3a5f" className={moving ? "lw-legA" : undefined} style={o(-2, -11)} />
        <rect x={0.4} y={-11} width={3.3} height={11} rx={1.2} fill="#24466f" className={moving ? "lw-legB" : undefined} style={o(2, -11)} />
        <rect x={-4} y={-2.6} width={5} height={3.2} rx={0.9} fill="#4a2c17" className={moving ? "lw-legA" : undefined} style={o(-2, -11)} />
        <rect x={0} y={-2.6} width={5} height={3.2} rx={0.9} fill="#4a2c17" className={moving ? "lw-legB" : undefined} style={o(2, -11)} />
        {/* back arm */}
        {moving && kind !== "carry" && <rect x={-1.3} y={-21} width={2.6} height={9.5} rx={1.2} fill={skin} opacity={0.85} className="lw-arm" style={o(0, -20)} />}
        {/* body + hi-vis vest */}
        <rect x={-4.8} y={-22.5} width={9.6} height={12.5} rx={2.4} fill="#334155" />
        <rect x={-4.8} y={-22.5} width={9.6} height={12.5} rx={2.4} fill={vest} />
        {!office && <rect x={-4.8} y={-16.4} width={9.6} height={1.7} fill="#e5e7eb" />}
        {!office && <rect x={-4.8} y={-13.2} width={9.6} height={1.7} fill="#e5e7eb" />}
        {office && <path d="M -1.5 -22.5 L 0 -19 L 1.5 -22.5 Z" fill="#f36f24" />}
        {/* head + hard hat */}
        <g className="lw-head" style={o(0, -23)}>
          <circle cx={0.6} cy={-26.5} r={3.8} fill={skin} />
          <path d="M -4.2 -27 A 4.6 4.6 0 0 1 5 -27 Z" fill={hat} />
          {!office && <rect x={-4.6} y={-27.6} width={11} height={1.5} rx={0.7} fill={hat} />}
          {!office && <rect x={1.6} y={-27.4} width={3.6} height={1.4} rx={0.5} fill="#1f2937" opacity={0.85} />}
          {!office && <path d="M -2.6 -26 Q -2 -23 1 -22.6" stroke="#111" strokeWidth={0.4} fill="none" />}
        </g>
        {/* front arm / tools */}
        {kind === "hammer" && (
          <g className="lw-hammer" style={o(1, -20)}>
            <rect x={-0.3} y={-21} width={2.6} height={9} rx={1.2} fill={skin} />
            <rect x={0.4} y={-13} width={1.4} height={7} fill="#7c4a1e" />
            <rect x={-1.6} y={-7} width={5.6} height={3} rx={0.6} fill="#9ca3af" />
          </g>
        )}
        {kind === "hammer" && (
          <g className="lw-spark" style={delay}>
            <circle cx={9} cy={-3} r={1.3} fill="#fde047" />
            <circle cx={12} cy={-6} r={0.9} fill="#fb923c" />
            <circle cx={11} cy={-1} r={0.8} fill="#fde047" />
          </g>
        )}
        {kind === "inspector" && (
          <g>
            <rect x={1} y={-20} width={2.6} height={7} rx={1.2} fill={skin} transform="rotate(-50 2 -20)" />
            <rect x={5.5} y={-21} width={5.5} height={7} rx={0.6} fill="#f8fafc" stroke="#64748b" strokeWidth={0.5} />
            <rect x={6.6} y={-19.5} width={3.2} height={0.7} fill="#94a3b8" />
            <rect x={6.6} y={-18} width={3.2} height={0.7} fill="#94a3b8" />
            <rect x={6.6} y={-16.5} width={2.2} height={0.7} fill="#94a3b8" />
          </g>
        )}
        {kind === "carry" && (
          <g>
            <rect x={-14} y={-26} width={30} height={2.4} rx={0.6} fill="#b45309" transform="rotate(-8 0 -24)" />
            <rect x={1} y={-23} width={2.6} height={6} rx={1.2} fill={skin} transform="rotate(-140 2 -22)" />
          </g>
        )}
        {office && (
          <g>
            <rect x={1} y={-20} width={2.6} height={7} rx={1.2} fill={skin} transform="rotate(-70 2 -20)" />
            <rect x={6} y={-19} width={3.6} height={4.4} rx={0.6} fill="#ffffff" />
            <path d="M 7 -20 q 1 -2 0 -4 M 8.6 -20 q 1 -2 0 -4" stroke="#e2e8f0" strokeWidth={0.5} fill="none" opacity={0.8} />
          </g>
        )}
        {(kind === "walk" || kind === "stand") && <rect x={-1.3} y={-21} width={2.6} height={9.5} rx={1.2} fill={office ? skin : "#1e3a5f"} className={kind === "walk" ? "lw-arm" : undefined} style={{ ...o(0, -20), animationDirection: "normal" }} />}
      </g>
    </g>
  );
}

const fmt = (n: number) => n.toFixed(1);

/**
 * A worker walking a route of straight legs (closed loop or there-and-back),
 * at a steady pace, turning to face the way he walks.
 */
export function Walker({ route, closed, seed, kind = "walk", speed = 22, scale = 1 }: { route: Pt[]; closed?: boolean; seed: number; kind?: WorkerKind; speed?: number; scale?: number }) {
  const legs: [Pt, Pt][] = [];
  const stops = closed ? [...route, route[0]] : [...route, ...route.slice(0, -1).reverse()];
  for (let i = 0; i < stops.length - 1; i++) legs.push([stops[i], stops[i + 1]]);
  const lens = legs.map(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y));
  const total = lens.reduce((s, l) => s + l, 0);
  if (total < 1) return null;
  const dur = total / speed;
  const begin = `-${fmt((Math.abs(seed * 7919) % 1000) / 1000 * dur)}s`;
  // Facing: right while x grows, flipped while it shrinks.
  const keyTimes: string[] = [];
  const values: string[] = [];
  let t = 0;
  legs.forEach(([a, b], i) => {
    keyTimes.push((t / total).toFixed(4));
    values.push(b.x >= a.x ? `${scale} ${scale}` : `${-scale} ${scale}`);
    t += lens[i];
  });
  const d = `M ${stops.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(" L ")}`;
  return (
    <g>
      <animateMotion dur={`${fmt(dur)}s`} begin={begin} repeatCount="indefinite" path={d} calcMode="paced" />
      <g>
        <animateTransform attributeName="transform" type="scale" dur={`${fmt(dur)}s`} begin={begin} repeatCount="indefinite" calcMode="discrete" keyTimes={keyTimes.join(";")} values={values.join(";")} />
        <Worker seed={seed} kind={kind} />
      </g>
    </g>
  );
}
