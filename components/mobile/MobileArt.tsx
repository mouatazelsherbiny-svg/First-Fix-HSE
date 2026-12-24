"use client";

/**
 * The phone app's home page and "REPORTS" pages, drawn 1:1 from the approved
 * mock-ups. The mock-ups are 738 x 1600; everything below is placed with
 * their own pixel coordinates on a 738-wide board that is then scaled to the
 * phone's width, so each word, card and photo sits exactly where the
 * mock-up has it on every phone. Only the empty space around the content
 * (status bar area, gap above the search / bottom bar) adapts to the
 * phone's height.
 */

import { useLayoutEffect, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { barlowCondensed, googleSans, montserrat, poppins } from "@/lib/fonts";
import { MOBILE_HOME } from "@/lib/mobileApp";

const W = 738;
const O = "#ff5a00";
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/* ---------------- the board ---------------- */

/** Full-screen board. children(h): h = visible height in mock-up pixels. */
function Board({ minH, bg, children }: { minH: number; bg: string; children: (h: number) => React.ReactNode }) {
  const probe = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useIso(() => {
    const el = probe.current;
    if (!el) return;
    const read = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let scale = box ? box.w / W : 0;
  let h = box ? box.h / scale : 0;
  // A little too short: shrink the board to fit. Much too short (landscape,
  // keyboard open): keep the full width and let the page scroll.
  if (box && h < minH) {
    if (h > minH * 0.85) scale = box.h / minH;
    h = minH;
  }
  return (
    <div className="relative mx-auto w-full max-w-xl overflow-hidden text-white" style={{ background: bg, minHeight: "calc(var(--mvh, 1dvh) * 100)", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute inset-x-0" style={{ top: 0, height: "calc(var(--mvh, 1dvh) * 100 - env(safe-area-inset-top) - env(safe-area-inset-bottom))" }} />
      {box && (
        <div className="relative" style={{ height: h * scale }}>
          <div className="absolute top-0" style={{ left: (box.w - W * scale) / 2, width: W, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
            {children(h)}
          </div>
        </div>
      )}
    </div>
  );
}

const at = (x: number, y: number, w: number, h: number): React.CSSProperties => ({ position: "absolute", left: x, top: y, width: w, height: h });

/** One line of text at the mock-up's baseline, size and letter spacing. */
function T({ x, y, s, ls = 0, f, w, c = "#fff", children }: { x: number; y: number; s: number; ls?: number; f: { style: { fontFamily: string } }; w: number; c?: string; children: string }) {
  return (
    <text x={x} y={y} fill={c} style={{ fontFamily: f.style.fontFamily, fontWeight: w, fontSize: s, letterSpacing: ls }}>
      {children}
    </text>
  );
}
function Bar({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={Math.min(w, h) / 2} fill={O} />;
}
/** The First Fix emblem (public/logo-icon.png is emblem + black wordmark). */
function Emblem({ x, y, d }: { x: number; y: number; d: number }) {
  const k = d / 600;
  return <span aria-hidden style={{ ...at(x, y, d, d), backgroundImage: "url('/logo-icon.png')", backgroundRepeat: "no-repeat", backgroundSize: `${1754 * k}px ${1242 * k}px`, backgroundPosition: `${-555 * k}px ${-160 * k}px` }} />;
}
function Wordmark({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/m-wordmark.webp" alt="First Fix" draggable={false} style={{ ...at(x, y, w, h), maxWidth: "none" }} />;
}
function Pic({ src, x, y, w, h, style }: { src: string; x: number; y: number; w: number; h: number; style?: React.CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} className="pointer-events-none select-none" style={{ ...at(x, y, w, h), maxWidth: "none", ...style }} />;
}

/* ---------------- icons, in mock-up coordinates ---------------- */

const line = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const CARD = "#0b0806";

/** Clipboard with orange ticks; x,y = top-left, sx/sy = size against 70 x 93. */
function Clip({ x, y, sx = 1, sy = 1 }: { x: number; y: number; sx?: number; sy?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`} {...line} strokeWidth={4.2} stroke="#fff">
      <path d="M18.5 13.4H10a8 8 0 0 0-8 8V83a8 8 0 0 0 8 8h50a8 8 0 0 0 8-8V21.4a8 8 0 0 0-8-8h-8.5" />
      <path d="M22.5 8.8H26c1 0 1.7-.6 2-1.5C29.3 4 31.5 2.1 35 2.1s5.7 1.9 7 5.2c.3.9 1 1.5 2 1.5h3.5a4 4 0 0 1 4 4v4.5a4 4 0 0 1-4 4h-25a4 4 0 0 1-4-4v-4.5a4 4 0 0 1 4-4Z" />
      {[37.5, 55, 72].map((cy) => (
        <g key={cy}>
          <path d={`M31.5 ${cy}h24.5`} strokeLinecap="butt" />
          <path d={`M13.5 ${cy - 0.5}l3.7 4 6.3-7.5`} stroke={O} strokeLinecap="butt" strokeLinejoin="miter" />
        </g>
      ))}
    </g>
  );
}
/** Draws a badge on top of the clipboard, with a dark gap around it. */
function Over({ d, c = O, fill = "none", sw = 3.6 }: { d: string; c?: string; fill?: string; sw?: number }) {
  return (
    <g {...line}>
      <path d={d} stroke={CARD} strokeWidth={14} fill={CARD} />
      <path d={d} stroke={c} strokeWidth={sw} fill={fill} />
    </g>
  );
}
const SCALLOP = Array.from({ length: 145 }, (_, i) => {
  const a = (i / 144) * Math.PI * 2;
  const r = 37.6 + 1.7 * Math.cos(12 * a);
  return `${i ? "L" : "M"}${(550.3 + r * Math.sin(a)).toFixed(1)} ${(1009.5 - r * Math.cos(a)).toFixed(1)}`;
}).join("") + "Z";

const ICONS = {
  observations: <Clip x={515} y={486} />,
  kpi: (
    <g {...line} stroke="#fff" strokeWidth={4} strokeLinejoin="round">
      <rect x={506} y={803} width={15.5} height={16} />
      <rect x={530.2} y={795} width={15.5} height={24} />
      <rect x={554.6} y={786} width={15.3} height={33} />
      <rect x={578.7} y={773} width={15.5} height={46} />
      <path d="M506 784.4C536 782 562 768 580 744.5l-9.7-5.2L591.7 731 591 753.5l-5.2-5C568 770 541 786 506 784.4Z" fill={O} stroke="none" />
    </g>
  ),
  award: (
    <g {...line} strokeWidth={3.6}>
      <path d="M524 1038l-10.5 20 12.5 0 6.3 9 11-19M576.7 1038l10.5 20-12.5 0-6.3 9-11-19" stroke={O} />
      <path d={SCALLOP} stroke="#fff" fill={CARD} strokeWidth={4.2} />
      <circle cx={550.3} cy={1009.5} r={23.5} stroke="#f0661f" />
      <path d="M538.5 1009.5l8 8.5 16.5-17" stroke="#ffeee6" strokeWidth={5} strokeLinecap="butt" strokeLinejoin="miter" />
    </g>
  ),
  helmet: (
    <>
      <Clip x={507.5} y={400} sx={0.97} sy={0.94} />
      <Over d="M556 475.5C555 459 565 447.5 580 447.5S605 459 604 475.5M555.5 475.5h49a4 4 0 0 1 0 10.5h-49a4 4 0 0 1 0-10.5Z" />
      <path d="M573.5 449v14.5M587 449v14.5" {...line} stroke={O} strokeWidth={3.6} />
    </>
  ),
  leaf: (
    <>
      <Clip x={507.5} y={627} sx={0.97} sy={0.94} />
      <Over d="M608 664.5C586 667.5 562 675 566 695.5 569.5 712 592 712.5 600.5 697.5 607.5 686 608.5 675 608 664.5Z" c="#84c12f" />
      <path d="M554.5 710.5C566 709 578 700 591 682M572 697.5l-1-9M581 691l10.5 1" {...line} stroke="#84c12f" strokeWidth={3.6} />
    </>
  ),
  bolt: (
    <>
      <Clip x={512.5} y={846.5} sx={0.92} sy={0.9} />
      <Over d="M580.5 872.5H591.5L585.5 896H598.5L569.5 931 575.5 907.5H561Z" />
    </>
  ),
  fire: (
    <>
      <Clip x={513} y={1083.5} sx={0.95} sy={0.915} />
      <Over d="M589 1113.5C590 1124 582 1127 579.5 1137.5 576 1135 575 1131 575 1127.5 566 1134 558.5 1143 559 1153.5 559.5 1162 565 1167.5 573 1169.5 569 1160 575 1152 581.5 1146.5 588 1152 594 1160 590 1169.5 599 1167.5 604.5 1160.5 604 1151 603.5 1143 600 1139 599.5 1132 597 1133.5 596 1136 595.5 1138.5 592 1131 594 1121 589 1113.5Z" fill="#8f0f08" />
    </>
  ),
  search: (
    <>
      <Clip x={500} y={632.5} sx={1.41} sy={1.3} />
      <g {...line}>
        <circle cx={584} cy={721.5} r={29} fill={CARD} />
        <path d="M602 740l25 23" stroke={CARD} strokeWidth={17} />
        <circle cx={584} cy={721.5} r={24.8} stroke={O} strokeWidth={3.6} />
        <path d="M602 739.5l7 6.5" stroke={O} strokeWidth={4} strokeLinecap="butt" />
        <rect x={-2} y={-4} width={26} height={8} rx={2.5} transform="translate(609.5 746.5) rotate(43)" stroke={O} strokeWidth={3.2} />
      </g>
    </>
  ),
};

/* ---------------- "REPORTS" pages (Daily / Monthly / Incident) ---------------- */

type L = [text: string, x: number, y: number, size: number, ls: number];
interface ArtCard {
  href: string;
  /** x, y, w, h, corner radius */
  box: [number, number, number, number, number];
  icon: keyof typeof ICONS;
  label: L[];
  bar: [number, number, number, number];
}

const PAGES: Record<"daily" | "monthly" | "incident", ArtCard[]> = {
  daily: [
    { href: "/m/reports/daily/observation", box: [432, 469, 236.5, 212, 40], icon: "observations", label: [["Observations", 466.2, 620.8, 23.6, 0.33]], bar: [516, 642, 68, 16] },
    { href: "/m/reports/daily/kpi", box: [432, 710, 236.5, 211.5, 40], icon: "kpi", label: [["KPI", 529.4, 861, 25.6, 0.1]], bar: [516, 882.5, 68, 16] },
    { href: "/m/reports/daily/good-practice", box: [432, 950.5, 236.5, 211.5, 40], icon: "award", label: [["Good Practice", 463.2, 1101.9, 23.8, 0.3]], bar: [516, 1123.5, 68, 16] },
  ],
  monthly: [
    { href: "/checklists/safety-health", box: [433.5, 379, 236, 210, 40], icon: "helmet", label: [["Health & Safety", 465.4, 519, 22.9, -0.49], ["Checklist", 500.2, 542.9, 22.4, -0.18]], bar: [518, 556, 66, 16] },
    { href: "/checklists/environmental", box: [433.5, 605.5, 236, 208, 40], icon: "leaf", label: [["Environmental", 472.4, 744, 22.9, -0.6], ["Checklist", 501.2, 767.9, 22.4, -0.3]], bar: [518, 781, 66, 16] },
    { href: "/checklists/tc-energization", box: [433.5, 830, 236, 215, 40], icon: "bolt", label: [["T&C and", 509.4, 958, 20.1, -0.3], ["Energization", 489.6, 980, 20, -0.04], ["Checklist", 505.3, 1001.9, 21, -0.61]], bar: [518, 1013.5, 66, 16] },
    { href: "/checklists/fire-assessment", box: [433.5, 1061.5, 236, 208.5, 40], icon: "fire", label: [["Fire Assessment", 462.5, 1200, 21.5, 0.14], ["Checklist", 501.2, 1223.9, 22.4, -0.3]], bar: [518, 1237, 66, 16] },
  ],
  incident: [
    { href: "/m/reports/iir", box: [416, 597.5, 279, 351.5, 46], icon: "search", label: [["Incident", 487.1, 802, 31.3, 0.57], ["Investigation", 445.1, 836, 31.3, 0.53], ["Report", 500.1, 870, 31.3, 0.77]], bar: [505, 897.5, 101, 20.5] },
  ],
};

/** Content ends at 1270, the search bar is 1401-1484 in the mock-up. */
const SEARCH_Y = 1401;

export function MobileReportsArt({ page }: { page: keyof typeof PAGES }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const cards = PAGES[page];
  return (
    <Board minH={1322} bg="#000">
      {(h) => {
        // 1600 high = the mock-up itself. Less: first the status-bar area
        // goes (the phone has its own), then the gap above the search bar.
        const spare = h - 1322;
        const gapCut = Math.max(0, 108 - spare);
        const top = Math.max(0, Math.min(66, 66 - (spare - 108)));
        return (
          <div className="absolute inset-x-0" style={{ top: -top, height: h + top }}>
            <Pic src="/brand/m-reports-bg.webp" x={0} y={0} w={430} h={1300} />
            <button type="button" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(MOBILE_HOME))} className="active:brightness-150" style={{ ...at(35, 82, 52, 53.5), background: "#3b3b3b", borderRadius: 11 }}>
              <svg viewBox="0 0 52 53.5" className="h-full w-full">
                <path d="M32 15.5 20.5 27 32 38.5" {...line} stroke="#fff" strokeWidth={4.2} />
              </svg>
            </button>
            <Emblem x={315.5} y={79.5} d={109} />
            <Wordmark x={258} y={193} w={221.5} h={43} />

            {cards.map((c) => (
              <Link
                key={c.href}
                href={c.href}
                aria-label={c.label.map((l) => l[0]).join(" ")}
                className="transition active:brightness-150"
                style={{
                  ...at(c.box[0], c.box[1], c.box[2], c.box[3]),
                  borderRadius: c.box[4],
                  border: "2px solid transparent",
                  background: `linear-gradient(${CARD}, ${CARD}) padding-box, linear-gradient(180deg, #f0a56e 0%, #d06a28 28%, #b9591d 60%, #e0813f 100%) border-box`,
                  boxShadow: "0 0 20px rgba(255,90,0,0.32), inset 0 0 34px rgba(255,90,0,0.2), inset 0 20px 34px -14px rgba(255,120,40,0.24)",
                }}
              />
            ))}

            <svg className="pointer-events-none absolute left-0 top-0" width={W} height={1300} viewBox={`0 0 ${W} 1300`} aria-hidden>
              <T x={131.5} y={309} s={57} ls={2.4} f={poppins} w={700}>HSE</T>
              <T x={263.5} y={309} s={57} ls={2.52} f={poppins} w={700} c={O}>REPORTING</T>
              <Bar x={257} y={328} w={225.5} h={14} />
              <g transform="translate(375.2 1040.3) rotate(-90)">
                <T x={0} y={0} s={118.2} ls={3.84} f={poppins} w={700} c="#f1f1f1">REPORTS</T>
              </g>
              <Bar x={363} y={1061} w={13.5} h={80} />
              <T x={63.8} y={1199} s={35.6} ls={-0.03} f={poppins} w={700}>Your platform for</T>
              <T x={62.1} y={1247} s={47} ls={0.44} f={poppins} w={700} c={O}>HSE Reports</T>
              {cards.map((c) => (
                <g key={c.href}>
                  {ICONS[c.icon]}
                  {c.label.map(([t, x, y, s, ls]) => (
                    <T key={y} x={x} y={y} s={s} ls={ls} f={poppins} w={page === "monthly" ? 600 : 700}>{t}</T>
                  ))}
                  <Bar x={c.bar[0]} y={c.bar[1]} w={c.bar[2]} h={c.bar[3]} />
                </g>
              ))}
            </svg>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                router.push(`/m/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
              }}
              style={{ ...at(34.5, SEARCH_Y - gapCut, 670, 83), border: "4px solid #fff", borderRadius: 42, background: "#000" }}
            >
              <input
                ref={(el) => el?.style.setProperty("font-size", "26.6px", "important")}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search..."
                aria-label="Search"
                enterKeyHint="search"
                className="absolute bg-transparent text-white outline-none placeholder:text-white"
                style={{ left: 24, top: 0, width: 545, height: 75, fontFamily: poppins.style.fontFamily, letterSpacing: "-0.4px" }}
              />
              <span className="absolute" style={{ left: 579, top: 4, width: 1.5, height: 65, background: "#a8a8a8" }} />
              <button type="submit" aria-label="Search" className="absolute" style={{ left: 582, top: 0, width: 80, height: 75 }}>
                <svg viewBox="0 0 80 75" className="h-full w-full">
                  <circle cx={43} cy={31} r={14.5} fill="none" stroke="#fff" strokeWidth={4.5} />
                  <path d="M32.5 42 22 52.5" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
                </svg>
              </button>
            </form>
          </div>
        );
      }}
    </Board>
  );
}

/* ---------------- home page ---------------- */

const BIG = [
  { href: "/m/reports/daily", label: "Daily", x: 45, w: 204 },
  { href: "/m/reports/monthly", label: "Monthly", x: 270, w: 201 },
  { href: "/m/reports/incident", label: "Incident Report", x: 491.5, w: 204 },
];
const SQUARE: React.CSSProperties = { borderRadius: 16, background: "linear-gradient(180deg, #1a1a1a, #2c2c2c)" };

export function MobileHomeArt({ project, count, onMenu, onBell, onProfile, onProjects }: { project: string; count: number; onMenu: () => void; onBell: () => void; onProfile: () => void; onProjects: () => void }) {
  return (
    <Board minH={1318} bg="#070707">
      {(h) => {
        // The bottom bar (MobileNav) ends 15 above the screen edge and is
        // 102 high, 73 under the banner — as in the mock-up.
        const spare = h - 1318;
        const top = Math.max(0, Math.min(84, 84 - (spare - 67)));
        return (
          <div className="absolute inset-x-0" style={{ top: -top, height: h + top }}>
            <button type="button" aria-label="Menu" onClick={onMenu} style={at(24, 112, 64, 64)}>
              <svg viewBox="24 112 64 64" className="h-full w-full">
                <path d="M41 131.5H71M41 143.5H71M41 155.5H63" stroke="#fff" strokeWidth={4.3} strokeLinecap="round" />
              </svg>
            </button>
            <Emblem x={111.5} y={106.5} d={73} />
            <Wordmark x={193.5} y={123} w={164.5} h={38} />
            <button type="button" aria-label="Notifications" onClick={onBell} style={{ ...at(544, 111, 68.5, 65), ...SQUARE }}>
              <svg viewBox="0 0 68.5 65" className="h-full w-full">
                <path d="M18.5 44.5h31.5c-3.8-3.3-4.6-7-4.6-14.5 0-7.5-4.6-12.5-11.2-12.5S23 22.5 23 30c0 7.5-.8 11.2-4.5 14.5ZM30.5 49.5c1.8 2 5.6 2 7.4 0M34.2 17v-2.5" {...line} stroke="#fff" strokeWidth={2.5} />
              </svg>
            </button>
            {count > 0 && (
              <span className="pointer-events-none absolute flex items-center justify-center rounded-full" style={{ top: 108, height: 34, minWidth: 34, left: 581, padding: "0 8px", background: O, fontFamily: googleSans.style.fontFamily, fontWeight: 500, fontSize: 20, lineHeight: 1 }}>
                {count > 99 ? "99+" : count}
              </span>
            )}
            <button type="button" aria-label="Profile" onClick={onProfile} style={{ ...at(639, 111, 68, 65), ...SQUARE }}>
              <svg viewBox="0 0 68 65" className="h-full w-full">
                <g {...line} stroke="#fff" strokeWidth={2.5}>
                  <circle cx={34} cy={23} r={9.2} />
                  <path d="M17.8 49.5c0-8.5 5.6-13.3 12.2-13.3h8c6.6 0 12.2 4.8 12.2 13.3Z" />
                </g>
              </svg>
            </button>

            {/* Site card */}
            <div className="overflow-hidden" style={{ ...at(18.5, 360.5, 702.5, 632.5), borderRadius: 46, background: "#070707", boxShadow: "0 0 16px rgba(255,90,0,0.22)" }}>
              <Pic src="/brand/m-home-hero.webp" x={1.5} y={1.5} w={699} h={448} style={{ maskImage: "linear-gradient(#000 82%, transparent)", WebkitMaskImage: "linear-gradient(#000 82%, transparent)" }} />
              <span className="pointer-events-none absolute inset-0" style={{ borderRadius: 46, border: `2.5px solid #f0600e` }} />
            </div>
            <button
              type="button"
              onClick={onProjects}
              className="absolute flex items-center active:brightness-125"
              style={{ right: W - 701, top: 389, height: 54.5, minWidth: 156, maxWidth: 400, borderRadius: 28, paddingLeft: 28, paddingRight: 20, gap: 8, background: "linear-gradient(180deg, #ff7a1f 0%, #f55a00 55%, #ee5200 100%)", boxShadow: "0 0 14px rgba(255,90,0,0.35)", fontFamily: googleSans.style.fontFamily, fontWeight: 500, fontSize: 22.3, letterSpacing: 0.4 }}
            >
              <span className="truncate">{project || "Projects"}</span>
              <svg width={11} height={18} viewBox="0 0 11 18" className="shrink-0">
                <path d="M2 2l7 7-7 7" {...line} stroke="#fff" strokeWidth={2.6} />
              </svg>
            </button>
            {BIG.map((b, i) => (
              <Link
                key={b.href}
                href={b.href}
                aria-label={b.label}
                className="transition active:brightness-150"
                style={{
                  ...at(b.x, 751, b.w, 202),
                  borderRadius: 29,
                  ...(i === 0
                    ? { border: "2px solid #ff7d2a", background: "radial-gradient(75% 75% at 50% 52%, #1c0f07 0%, #2a1306 55%, #6b2c08 100%)", boxShadow: "0 0 20px rgba(255,90,0,0.55), inset 0 0 26px rgba(255,100,10,0.35)" }
                    : { border: "1.5px solid #3a3a3a", background: "linear-gradient(180deg, #1f1f1f 0%, #111 45%, #161616 100%)" }),
                }}
              />
            ))}

            {/* Latest HSE update */}
            <div className="overflow-hidden" style={{ ...at(19, 1037, 702, 242), borderRadius: 40, border: "2px solid #4a4a4a" }}>
              <Pic src="/brand/m-home-banner.webp" x={-1} y={-1} w={700} h={241} />
            </div>

            <svg className="pointer-events-none absolute left-0 top-0" width={W} height={1300} viewBox={`0 0 ${W} 1300`} aria-hidden>
              <T x={38.5} y={243} s={26.5} ls={1.62} f={googleSans} w={400}>WELCOME TO FIRST FIX</T>
              <T x={36.7} y={306} s={61.4} ls={1.61} f={montserrat} w={800}>HSE</T>
              <T x={188.7} y={306} s={61.4} ls={0.16} f={montserrat} w={800} c={O}>REPORTING</T>
              <Bar x={38.5} y={323.5} w={131} h={8.5} />
              <T x={48.6} y={517} s={72.9} ls={0.6} f={barlowCondensed} w={700}>HSE</T>
              <T x={49.2} y={574.5} s={62.9} ls={0.1} f={barlowCondensed} w={700} c={O}>REPORTING</T>
              <T x={51.2} y={613} s={22.3} ls={0.08} f={googleSans} w={400}>Report. Monitor. Improve</T>
              <T x={51.6} y={641} s={22.3} ls={-0.14} f={googleSans} w={400}>Workplace Safety.</T>

              {/* Daily */}
              <g {...line} stroke="#fff" strokeWidth={3.5}>
                <path d="M130 789h-8.5a7 7 0 0 0-7 7v46a7 7 0 0 0 7 7h51a7 7 0 0 0 7-7v-46a7 7 0 0 0-7-7H164" />
                <path d="M134.5 785.5h3.3c1.2 0 2-.6 2.6-1.7 1.3-2.3 3.4-3.3 6.6-3.3s5.3 1 6.6 3.3c.6 1.1 1.4 1.7 2.6 1.7h3.3a4 4 0 0 1 4 4v3.5a4 4 0 0 1-4 4h-25a4 4 0 0 1-4-4v-3.5a4 4 0 0 1 4-4Z" />
                <path d="M144 807h23M144 814.5h16M144 824.5h23M144 832h16" strokeLinecap="butt" strokeWidth={3} />
                <path d="M124.5 812l4.5 5 9-10.5M124.5 830l4.5 5 9-10.5" stroke={O} strokeWidth={3} />
              </g>
              <T x={113.8} y={889} s={27.9} ls={0.36} f={googleSans} w={600}>Daily</T>
              <Bar x={123} y={917} w={49} h={9} />
              {/* Monthly */}
              <g {...line} stroke="#fff" strokeWidth={3.5}>
                <path d="M349.5 790.5h-7a8 8 0 0 0-8 8V841a8 8 0 0 0 8 8h54.5a8 8 0 0 0 8-8v-42.5a8 8 0 0 0-8-8h-7M359.5 790.5h20.5M335 806.5h70" />
                <path d="M351 788.5a3.5 3.5 0 0 1 7 0v5.5a3.5 3.5 0 0 1-7 0ZM382.5 788.5a3.5 3.5 0 0 1 7 0v5.5a3.5 3.5 0 0 1-7 0Z" strokeWidth={3} />
              </g>
              {[346, 364.5, 383.5].map((x) => [814, 829.5].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={11.5} height={10} rx={1.5} fill={O} />))}
              <T x={316.8} y={889} s={27.9} ls={-0.08} f={googleSans} w={600}>Monthly</T>
              <Bar x={346.5} y={917} w={49} h={9} />
              {/* Incident Report */}
              <path d="M587.3 787.5 557 838.5a6.3 6.3 0 0 0 5.4 9.5h60.7a6.3 6.3 0 0 0 5.4-9.5L598.1 787.5a6.3 6.3 0 0 0-10.8 0Z" {...line} stroke={O} strokeWidth={4} />
              <path d="M589 806.5a3.8 3.8 0 0 1 7.6 0l-1.3 14.5a2.5 2.5 0 0 1-5 0Z" fill={O} />
              <circle cx={592.8} cy={832} r={4.3} fill={O} />
              <T x={547} y={878} s={25.1} ls={0.04} f={googleSans} w={600}>Incident</T>
              <T x={555} y={903} s={25.1} ls={-0.36} f={googleSans} w={600}>Report</T>
              <Bar x={570} y={917} w={49} h={9} />

              <Bar x={52.5} y={1069} w={12.5} h={33} />
              <T x={82} y={1094} s={25.1} ls={1.13} f={googleSans} w={400}>LATEST HSE UPDATE</T>
              <T x={58.6} y={1149} s={41.9} ls={0.13} f={googleSans} w={700}>Keep Your Site Safe</T>
              <T x={60} y={1192} s={25.1} ls={0.41} f={googleSans} w={400}>Report incidents on time and</T>
              <T x={60.4} y={1220.6} s={25.1} ls={0.5} f={googleSans} w={400}>stay compliant.</T>
            </svg>
          </div>
        );
      }}
    </Board>
  );
}
