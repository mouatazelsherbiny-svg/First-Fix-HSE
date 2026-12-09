"use client";

/**
 * Site workers drawn at full size for the construction-site view
 * (SiteScene), in side profile facing right, feet at (0, 0), about 185 units
 * tall. Every one wears the site PPE: hard hat with chin strap, safety
 * glasses, hi-vis vest with reflective tape over coveralls, gloves and safety
 * boots; work at height adds a full-body harness and lanyard, the driller
 * wears ear defenders.
 */

export type Pose = "walk" | "carry" | "shovel" | "inspect" | "banksman" | "height" | "drill";

export const SITE_PEOPLE_CSS = `
  .sp-g { transform-box: view-box }
  @keyframes sp-leg { 0%,100% { transform: rotate(24deg) } 50% { transform: rotate(-24deg) } }
  @keyframes sp-arm { 0%,100% { transform: rotate(-22deg) } 50% { transform: rotate(22deg) } }
  @keyframes sp-bob { 0%,100% { transform: translateY(0) } 25%,75% { transform: translateY(-3px) } }
  .sp-legA { animation: sp-leg 1s linear infinite }
  .sp-legB { animation: sp-leg 1s linear infinite reverse }
  .sp-armA { animation: sp-arm 1s linear infinite }
  .sp-armB { animation: sp-arm 1s linear infinite reverse }
  .sp-bob { animation: sp-bob 1s ease-in-out infinite }
  .sp-slow .sp-legA, .sp-slow .sp-legB, .sp-slow .sp-armA, .sp-slow .sp-armB, .sp-slow .sp-bob { animation-duration: 1.6s }
  @keyframes sp-dig { 0%,100% { transform: rotate(0) } 40% { transform: rotate(28deg) } 60% { transform: rotate(30deg) } }
  .sp-dig { animation: sp-dig 2.2s ease-in-out infinite }
  @keyframes sp-dirt { 0%,55% { opacity: 0; transform: translate(0,0) } 65% { opacity: 1 } 100% { opacity: 0; transform: translate(-40px,-30px) } }
  .sp-dirt { animation: sp-dirt 2.2s ease-out infinite }
  @keyframes sp-signal { 0%,100% { transform: rotate(-160deg) } 50% { transform: rotate(-120deg) } }
  .sp-signal { animation: sp-signal 1.4s ease-in-out infinite }
  @keyframes sp-work { 0%,100% { transform: rotate(-75deg) } 50% { transform: rotate(-62deg) } }
  .sp-work { animation: sp-work .9s ease-in-out infinite }
  @keyframes sp-spark { 0%,100% { opacity: 0; transform: translate(0,0) scale(.5) } 30% { opacity: 1 } 70% { opacity: 0; transform: translate(14px,22px) scale(1) } }
  .sp-spark { transform-box: fill-box; animation: sp-spark .5s linear infinite }
  @keyframes sp-buzz { 0%,100% { transform: translate(0,0) } 50% { transform: translate(1px,-1px) } }
  .sp-buzz { animation: sp-buzz .08s linear infinite }
`;

const SKIN = [
  ["#8d5524", "#74451d"],
  ["#c68642", "#a86f35"],
  ["#e0ac69", "#c18f52"],
  ["#5c3a21", "#4a2e19"],
  ["#f1c27d", "#d6a764"],
];
const VEST = ["#ff7a1a", "#d4ff2e", "#ff7a1a", "#ffd60a"];
const COVER = ["#1e3a5f", "#24476f", "#2f3b4c", "#1d4e89"];
const HAT = ["#ffd60a", "#ffffff", "#ff7a1a", "#ffd60a", "#2563eb"];

interface Props {
  pose?: Pose;
  seed?: number;
  /** White helmet and green "HSE" vest. */
  hse?: boolean;
  /** For "height": how far up (in units) the lanyard's anchor is above the shoulders. */
  anchor?: number;
}

/** A rotation about (cx, cy) in the figure's own coordinates, swinging between a and b. */
function Swing({ a, b, cx, cy, dur, delay = 0, hold }: { a: number; b: number; cx: number; cy: number; dur: number; delay?: number; hold?: boolean }) {
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      values={hold ? `${a} ${cx} ${cy};${b} ${cx} ${cy};${b} ${cx} ${cy};${a} ${cx} ${cy}` : `${a} ${cx} ${cy};${b} ${cx} ${cy};${a} ${cx} ${cy}`}
      keyTimes={hold ? "0;0.4;0.6;1" : "0;0.5;1"}
      dur={`${dur}s`}
      begin={`-${delay.toFixed(2)}s`}
      repeatCount="indefinite"
    />
  );
}

export function SiteWorker({ pose = "walk", seed = 0, hse, anchor = 70 }: Props) {
  const [skin, skinDark] = SKIN[seed % SKIN.length];
  const vest = hse ? "#22c55e" : VEST[seed % VEST.length];
  const cover = COVER[(seed >> 1) % COVER.length];
  const coverDark = "#14243b";
  const hat = hse ? "#ffffff" : pose === "banksman" ? "#ffffff" : HAT[(seed >> 2) % HAT.length];
  const glove = seed % 2 ? "#f5c518" : "#9ca3af";
  const walking = pose === "walk" || pose === "carry" || pose === "inspect";
  const d = { animationDelay: `-${(seed % 10) / 10}s` };
  const step = pose === "inspect" ? 1.6 : 1;
  const lag = ((seed % 10) / 10) * step;

  const leg = (near: boolean) => (
    <g transform={!walking && pose === "shovel" ? `rotate(${near ? -14 : 16} 0 -92)` : undefined}>
      {walking && <Swing a={near ? 24 : -24} b={near ? -24 : 24} cx={0} cy={-92} dur={step} delay={lag} />}
      <rect x={-9} y={-94} width={18} height={84} rx={8} fill={near ? cover : coverDark} />
      {/* reflective knee tape */}
      <rect x={-9} y={-46} width={18} height={5} fill={near ? "#e5e7eb" : "#9ca3af"} />
      {/* safety boot: leather upper, steel toe cap, heavy sole */}
      <path d="M -10 -16 L 8 -16 Q 12 -8 22 -7 Q 27 -6 27 -1 L 27 1 L -11 1 Z" fill={near ? "#4a2c17" : "#341f10"} />
      <path d="M 14 -8 Q 22 -8 27 -3" stroke="#6b4423" strokeWidth={2} fill="none" />
      <rect x={-12} y={0} width={40} height={4} rx={2} fill="#111" />
    </g>
  );

  // An arm hanging from the shoulder, swung by the animation or set by `rot`.
  const arm = (near: boolean, cls: string, rot?: number, children?: React.ReactNode) => (
    <g transform={rot !== undefined ? `rotate(${rot} 2 -150)` : undefined}>
      {cls && <Swing a={cls === "sp-armA" ? -22 : 22} b={cls === "sp-armA" ? 22 : -22} cx={2} cy={-150} dur={step} delay={lag} />}
      <rect x={-6} y={-154} width={15} height={56} rx={7} fill={near ? cover : coverDark} />
      <rect x={-6} y={-122} width={15} height={4} fill={near ? "#e5e7eb" : "#9ca3af"} opacity={0.8} />
      <rect x={-5} y={-102} width={14} height={14} rx={5} fill={glove} />
      {children}
    </g>
  );

  // Opposite arm to leg, as people walk.
  const swingNear = walking && pose === "walk" ? "sp-armA" : "";
  const swingFar = walking && pose === "walk" ? "sp-armB" : "";

  let farArm: React.ReactNode = arm(false, swingFar);
  let nearArm: React.ReactNode = arm(true, swingNear);
  let extra: React.ReactNode = null;

  if (pose === "shovel") farArm = arm(false, "", -40);
  if (pose === "carry") {
    farArm = arm(false, "", -165);
    nearArm = arm(true, "", -160);
    extra = (
      <g>
        <rect x={-80} y={-172} width={170} height={9} rx={2} fill="#c08a4a" />
        <rect x={-80} y={-172} width={170} height={3} fill="#d9a766" />
      </g>
    );
  }
  if (pose === "inspect") {
    farArm = arm(false, "sp-armA");
    nearArm = arm(true, "", -70, <rect x={-8} y={-96} width={30} height={22} rx={3} fill="#0f172a" stroke="#475569" strokeWidth={2} transform="rotate(70 2 -95)" />);
  }
  if (pose === "banksman") {
    // Radio at the mouth, the other hand signalling the crane.
    farArm = arm(false, "", -140, <g><rect x={-2} y={-98} width={10} height={20} rx={2} fill="#111" /><rect x={5} y={-106} width={2} height={10} fill="#111" /></g>);
    nearArm = (
      <g>
        <Swing a={-160} b={-120} cx={2} cy={-150} dur={1.4} delay={lag} />
        <rect x={-6} y={-154} width={15} height={56} rx={7} fill={cover} />
        <rect x={-5} y={-102} width={14} height={14} rx={5} fill={glove} />
      </g>
    );
  }
  if (pose === "height" || pose === "drill") {
    farArm = arm(false, "", -78);
    nearArm = (
      <g>
        <Swing a={-75} b={-62} cx={2} cy={-150} dur={0.9} delay={lag} />
        <rect x={-6} y={-154} width={15} height={56} rx={7} fill={cover} />
        <rect x={-5} y={-102} width={14} height={14} rx={5} fill={glove} />
        {pose === "drill" && (
          <g className="sp-buzz">
            <rect x={-8} y={-92} width={22} height={16} rx={3} fill="#f59e0b" />
            <rect x={-2} y={-78} width={8} height={14} rx={2} fill="#111" />
            <rect x={14} y={-88} width={16} height={4} fill="#9ca3af" />
          </g>
        )}
      </g>
    );
  }

  const shovel = pose === "shovel" && (
    <g>
      <line x1={-30} y1={-150} x2={52} y2={-8} stroke="#8b5a2b" strokeWidth={6} strokeLinecap="round" />
      <path d="M 44 -18 L 66 -6 L 62 10 L 40 2 Z" fill="#6b7280" />
      <g className="sp-dirt" style={d}>
        <circle cx={58} cy={-4} r={4} fill="#a0743f" />
        <circle cx={64} cy={-10} r={3} fill="#8a6234" />
      </g>
    </g>
  );

  const body = (
    <g>
      {/* torso: coveralls, then the hi-vis vest with reflective tape */}
      <rect x={-18} y={-160} width={36} height={74} rx={12} fill={cover} />
      <path d="M -19 -158 L 19 -158 L 20 -102 L -20 -102 Z" fill={vest} />
      <rect x={-20} y={-134} width={40} height={6} fill="#e5e7eb" />
      <rect x={-20} y={-118} width={40} height={6} fill="#e5e7eb" />
      <rect x={-4} y={-158} width={8} height={24} fill="#e5e7eb" />
      {hse && (
        <text x={0} y={-106} textAnchor="middle" fontSize={9} fontWeight={900} fill="#064e3b">
          HSE
        </text>
      )}
      <rect x={-19} y={-98} width={38} height={6} rx={2} fill="#1f2937" />
      {/* full-body harness: chest and shoulder straps, D-ring and lanyard to the anchor */}
      {pose === "height" && (
        <g>
          <path d="M -12 -158 L 10 -100 M 12 -158 L -10 -100 M -18 -96 L 18 -96" stroke="#facc15" strokeWidth={4} fill="none" />
          <path d="M -12 -158 L 10 -100 M 12 -158 L -10 -100" stroke="#111" strokeWidth={1} strokeDasharray="3 3" fill="none" />
          <circle cx={-16} cy={-150} r={4} fill="none" stroke="#9ca3af" strokeWidth={2.5} />
          <path d={`M -16 -150 Q -40 ${-150 - anchor / 2} -10 ${-150 - anchor}`} stroke="#ef4444" strokeWidth={3} fill="none" />
          <rect x={-16} y={-154 - anchor} width={12} height={8} rx={2} fill="#9ca3af" />
        </g>
      )}
      {/* neck and head in profile */}
      <rect x={-4} y={-170} width={12} height={14} fill={skinDark} />
      <circle cx={3} cy={-182} r={14} fill={skin} />
      <path d="M 15 -186 Q 21 -180 16 -176 Z" fill={skin} />
      <path d="M 10 -170 Q 14 -168 17 -171" stroke={skinDark} strokeWidth={1.6} fill="none" />
      <ellipse cx={-3} cy={-182} rx={3} ry={4.5} fill={skinDark} />
      {/* safety glasses */}
      <rect x={8} y={-188} width={10} height={6} rx={2} fill="#93c5fd" opacity={0.75} stroke="#111" strokeWidth={1.4} />
      <line x1={-3} y1={-186} x2={8} y2={-185} stroke="#111" strokeWidth={1.5} />
      {/* hard hat: shell, ridge, brim and chin strap */}
      <path d="M -13 -191 Q -12 -210 4 -211 Q 20 -210 19 -191 Z" fill={hat} />
      <path d="M 3 -211 L 3 -192" stroke="#00000022" strokeWidth={3} />
      <path d="M -15 -192 L 27 -192 Q 27 -188 19 -188 L -15 -188 Z" fill={hat} stroke="#00000033" strokeWidth={1} />
      <path d="M -6 -189 Q -4 -170 10 -168" stroke="#111" strokeWidth={1.3} fill="none" />
      {pose === "drill" && (
        <g>
          <path d="M -3 -192 Q -12 -184 -5 -176" stroke="#111" strokeWidth={2.5} fill="none" />
          <ellipse cx={-4} cy={-180} rx={6} ry={8} fill="#ef4444" stroke="#111" strokeWidth={1.2} />
        </g>
      )}
    </g>
  );

  return (
    <g className={pose === "inspect" ? "sp-slow" : undefined}>
      <ellipse cx={6} cy={2} rx={34} ry={7} fill="#000" opacity={0.28} />
      <g>
        {walking && <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0;0 -3;0 0" dur={`${step}s`} begin={`-${lag.toFixed(2)}s`} repeatCount="indefinite" />}
        {farArm}
        {leg(false)}
        {pose === "shovel" ? (
          <g>
            <Swing a={0} b={28} cx={0} cy={-92} dur={2.2} delay={lag} hold />
            {body}
            {shovel}
            {arm(true, "", -55)}
          </g>
        ) : (
          body
        )}
        {leg(true)}
        {pose !== "shovel" && nearArm}
        {extra}
      </g>
      {pose === "drill" && (
        <g>
          {[0, 1, 2].map((i) => (
            <circle key={i} className="sp-spark" cx={78} cy={-140 + i * 4} r={2.4} fill={i ? "#fde047" : "#fb923c"} style={{ animationDelay: `-${i * 0.17}s` }} />
          ))}
        </g>
      )}
    </g>
  );
}

const fmt = (n: number) => n.toFixed(1);

/** A SiteWorker walking there and back between two points, turning round at each end. */
export function SiteWalker({ from, to, seed = 0, pose = "walk", scale = 1, speed = 60, hse }: { from: { x: number; y: number }; to: { x: number; y: number }; seed?: number; pose?: Pose; scale?: number; speed?: number; hse?: boolean }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const dur = (2 * len) / speed;
  const right = to.x >= from.x;
  const path = `M ${fmt(from.x)},${fmt(from.y)} L ${fmt(to.x)},${fmt(to.y)} L ${fmt(from.x)},${fmt(from.y)}`;
  const begin = `-${fmt(((seed * 37) % 100) / 100 * dur)}s`;
  return (
    <g>
      <animateMotion dur={`${fmt(dur)}s`} begin={begin} repeatCount="indefinite" path={path} calcMode="linear" keyPoints="0;0.5;1" keyTimes="0;0.5;1" />
      <g>
        <animateTransform attributeName="transform" type="scale" dur={`${fmt(dur)}s`} begin={begin} repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.5" values={right ? `${scale} ${scale};${-scale} ${scale}` : `${-scale} ${scale};${scale} ${scale}`} />
        <SiteWorker seed={seed} pose={pose} hse={hse} />
      </g>
    </g>
  );
}
