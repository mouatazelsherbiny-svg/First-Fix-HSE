"use client";

/**
 * HSE Team → Organization Chart, drawn like the Operation Grouping map
 * (/qiddiya-workforce): a blueprint sheet with the team running left to right.
 * It opens on the HSSE Director; a tap opens only the next level
 * (Director → his team → regions → each project's person). Drag to move,
 * scroll / pinch to zoom, search for a name, details on the right.
 * People come from lib/orgChart.ts.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Maximize2, Minus, Phone, Plus, Search } from "lucide-react";
import { DIRECTOR_REPORTS, HSE_DIRECTOR, REGIONAL_HSEM_ID, REGIONAL_TEAM, type OrgPerson } from "@/lib/orgChart";

interface Node {
  id: string;
  name: string;
  title: string;
  person?: OrgPerson;
  color: string;
  depth: number;
  parent: Node | null;
  children: Node[];
}

const REGION_ORDER = ["Shura Island", "Amaala Projects", "Riyadh", "Jeddah / Makkah", "Madinah"];
const REGION_COLORS = ["#7cc4ff", "#7fd98d", "#f3b33f", "#d58bdc", "#f0a58e"];
const LEVELS = ["HSSE Director", "Director's team", "Region", "Project HSE"];

const CARD_W = 250;
const CARD_H = 74;
const REGION_H = 56;
const COL = CARD_W + 100;
const ROW_GAP = 14;

const heightOf = (n: Node) => (n.person ? CARD_H : REGION_H);

function buildTree(): Node {
  const make = (id: string, name: string, title: string, color: string, parent: Node | null, person?: OrgPerson): Node => {
    const n: Node = { id, name, title, color, parent, person, depth: parent ? parent.depth + 1 : 0, children: [] };
    parent?.children.push(n);
    return n;
  };
  const of = (p: OrgPerson, color: string, parent: Node | null) => make(p.id, p.name, p.title, color, parent, p);
  const root = of(HSE_DIRECTOR, "#f36f24", null);
  DIRECTOR_REPORTS.forEach((p) => of(p, p.id === REGIONAL_HSEM_ID ? "#f3b33f" : "#3cc6cf", root));
  const regional = root.children.find((n) => n.id === REGIONAL_HSEM_ID);
  if (regional) {
    REGIONAL_TEAM.filter((p) => !p.group).forEach((p) => of(p, "#c9d6d9", regional));
    const rank = (g: string) => (REGION_ORDER.indexOf(g) + 1 || 99);
    Array.from(new Set(REGIONAL_TEAM.flatMap((p) => (p.group ? [p.group] : []))))
      .sort((a, b) => rank(a) - rank(b))
      .forEach((g, i) => {
        const people = REGIONAL_TEAM.filter((p) => p.group === g);
        const color = REGION_COLORS[i % REGION_COLORS.length];
        const region = make(`region:${g}`, g, `${people.length} ${people.length === 1 ? "project" : "projects"}`, color, regional);
        people.forEach((p) => of(p, color, region));
      });
  }
  return root;
}

const pathOf = (n: Node): Node[] => (n.parent ? [...pathOf(n.parent), n] : [n]);
const descendants = (n: Node): Node[] => n.children.flatMap((c) => [c, ...descendants(c)]);
const peopleUnder = (n: Node) => descendants(n).filter((d) => d.person).length;

/** Positions (left edge, vertical middle) of everything showing: the nodes on `open` and their children. */
function layout(root: Node, open: Set<string>) {
  const pos = new Map<string, { n: Node; x: number; y: number }>();
  const place = (n: Node, top: number): number => {
    const own = heightOf(n);
    const kids = open.has(n.id) ? n.children : [];
    let y = top + own / 2;
    let used = own;
    if (kids.length) {
      let t = top;
      kids.forEach((c) => (t += place(c, t) + ROW_GAP));
      used = Math.max(own, t - ROW_GAP - top);
      y = (pos.get(kids[0].id)!.y + pos.get(kids[kids.length - 1].id)!.y) / 2;
    }
    pos.set(n.id, { n, x: n.depth * COL, y });
    return used;
  };
  place(root, 0);
  return pos;
}

interface View {
  x: number;
  y: number;
  k: number;
}

const clampK = (k: number) => Math.min(2.2, Math.max(0.25, k));
const PANEL: React.CSSProperties = { background: "rgba(7,26,48,0.92)", borderColor: "rgba(170,205,240,0.18)" };

export default function OrgMap() {
  const root = useMemo(buildTree, []);
  const all = useMemo(() => [root, ...descendants(root)], [root]);
  // The picked node: it and the nodes above it are open. null = the Director alone.
  const [picked, setPicked] = useState<Node | null>(null);
  const [query, setQuery] = useState("");

  const path = useMemo(() => (picked ? pathOf(picked) : []), [picked]);
  const pos = useMemo(() => layout(root, new Set(path.map((n) => n.id))), [root, path]);
  const shown = Array.from(pos.values());

  // ---- Pan & zoom ----
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [gliding, setGliding] = useState(false);

  /** Glide so the picked node and what it opened are in view. */
  const fit = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const W = el.clientWidth;
    const H = el.clientHeight;
    if (!W || !H) return;
    const focus = picked ? picked.children.length ? [picked, ...picked.children] : [picked, ...(picked.parent ? [picked.parent, ...picked.parent.children] : [])] : [root];
    const at = focus.map((n) => pos.get(n.id)).filter((p): p is { n: Node; x: number; y: number } => !!p);
    const x0 = Math.min(...at.map((p) => p.x));
    const x1 = Math.max(...at.map((p) => p.x)) + CARD_W;
    const y0 = Math.min(...at.map((p) => p.y - heightOf(p.n) / 2));
    const y1 = Math.max(...at.map((p) => p.y + heightOf(p.n) / 2));
    const pad = 28;
    const k = clampK(Math.min(1.1, (W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0)));
    setGliding(true);
    setView({ k, x: W / 2 - (k * (x0 + x1)) / 2, y: H / 2 - (k * (y0 + y1)) / 2 });
  }, [picked, pos, root]);

  useEffect(() => {
    fit();
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setView((v) => {
      const k = clampK(v.k * factor);
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setGliding(false);
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const onPointerDown = (e: React.PointerEvent) => {
    if (pointers.current.size === 0) moved.current = 0;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    const el = stage.current;
    if (!prev || !el) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    moved.current += Math.abs(dx) + Math.abs(dy);
    if (moved.current < 5) return;
    // Captured only once it is a drag, so a plain tap still reaches the card.
    if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
    setGliding(false);
    const others = Array.from(pointers.current).filter(([id]) => id !== e.pointerId);
    if (others.length) {
      const o = others[0][1];
      const r = el.getBoundingClientRect();
      const before = Math.hypot(prev.x - o.x, prev.y - o.y) || 1;
      zoomAt(Math.hypot(e.clientX - o.x, e.clientY - o.y) / before, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top);
    } else {
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerEnd = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  const tap = (n: Node) => {
    if (moved.current >= 5) return; // it was a drag
    // Tapping an open card folds it again.
    const isOpen = path.includes(n) && n.children.length > 0;
    setPicked(isOpen && picked === n ? n.parent : isOpen && n === root ? null : n);
  };
  const pick = (n: Node) => {
    moved.current = 0;
    setPicked(n);
    setQuery("");
  };
  const zoomButton = (factor: number) => {
    const el = stage.current;
    if (!el) return;
    setGliding(true);
    zoomAt(factor, el.clientWidth / 2, el.clientHeight / 2);
  };

  const q = query.trim().toLowerCase();
  const results = q ? all.filter((n) => [n.name, n.title, n.person?.phone ?? "", n.parent?.name ?? ""].some((v) => v.toLowerCase().includes(q))).slice(0, 8) : [];

  const detail = picked ?? root;
  const level = picked ? Math.min(picked.depth + (picked.children.length ? 1 : 0), LEVELS.length - 1) : 0;
  const grid = 24 * view.k;

  const stats: [number, string][] = [
    [all.filter((n) => n.person).length, "People"],
    [all.filter((n) => !n.person).length, "Regions"],
    [REGIONAL_TEAM.length, "Projects"],
  ];

  return (
    <div dir="ltr" className="grid overflow-hidden rounded-2xl border border-white/10 text-[#e9eef0] lg:h-[max(560px,calc(100vh-11.5rem))] lg:grid-cols-[250px_minmax(0,1fr)_270px]" style={{ background: "#0b2746" }}>
      {/* ---- Left: title, search, levels ---- */}
      <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-b p-4 lg:border-b-0 lg:border-r" style={PANEL}>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7f9bb8]">First Fix</p>
          <h2 className="mt-1 text-2xl font-bold leading-none">
            HSE <span className="text-[#f3b33f]">Team</span>
          </h2>
          <p className="mt-2 text-[13px] leading-snug text-[#b3c7dc]">Tap the Director to open his team, then tap again for the next level.</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.map(([v, l]) => (
            <div key={l} className="border-t border-white/15 pt-2">
              <b className="block text-xl font-semibold leading-none tabular-nums">{v}</b>
              <span className="text-[10px] uppercase tracking-wide text-[#7f9bb8]">{l}</span>
            </div>
          ))}
        </div>
        <div>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f9bb8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a name or project…"
              className="w-full rounded-lg border border-white/15 bg-white/5 py-2 pl-9 pr-3 text-[13px] text-white outline-none focus:border-[#f3b33f]"
            />
          </label>
          {q && (
            <ul className="mt-1.5 rounded-lg border border-white/15 p-1" style={{ background: "#06162a" }}>
              {results.length === 0 && <li className="px-2 py-1.5 text-xs text-[#7f9bb8]">No match</li>}
              {results.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => pick(n)} className="block w-full rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-white/10">
                    {n.name}
                    <small className="block text-[11px] text-[#7f9bb8]">{n.title}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ol className="hidden space-y-0.5 lg:mt-auto lg:block">
          <li className="mb-1 text-[10.5px] uppercase tracking-[0.14em] text-[#7f9bb8]">Level</li>
          {LEVELS.map((l, i) => (
            <li key={l} className={`flex items-center gap-2.5 rounded-md px-2 py-1 text-[12.5px] ${i === level ? "bg-white/[0.07] text-white" : i < level ? "text-[#b3c7dc]" : "text-[#7f9bb8]"}`}>
              <i className="h-2.5 w-2.5 rounded-full border" style={i === level ? { background: "#f3b33f", borderColor: "#f3b33f", boxShadow: "0 0 10px #f3b33f" } : { borderColor: "currentColor", background: i < level ? "currentColor" : undefined }} />
              {l}
            </li>
          ))}
        </ol>
      </aside>

      {/* ---- Middle: the map ---- */}
      <div
        ref={stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={onPointerEnd}
        className="relative h-[62vh] min-w-0 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing lg:h-auto"
        style={{
          backgroundColor: "#0b2746",
          backgroundImage:
            "linear-gradient(rgba(170,205,240,.13) 1px, transparent 1px), linear-gradient(90deg, rgba(170,205,240,.13) 1px, transparent 1px), linear-gradient(rgba(170,205,240,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(170,205,240,.06) 1px, transparent 1px)",
          backgroundSize: `${grid * 5}px ${grid * 5}px, ${grid * 5}px ${grid * 5}px, ${grid}px ${grid}px, ${grid}px ${grid}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transition: gliding ? "transform .6s cubic-bezier(.4,0,.2,1)" : undefined }}
        >
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
            {shown.map(({ n, x, y }) => {
              const p = n.parent && pos.get(n.parent.id);
              if (!p) return null;
              const x1 = p.x + CARD_W;
              const mx = x - 30;
              const dy = y - p.y;
              const s = Math.sign(dy);
              const r = Math.min(8, Math.abs(dy) / 2);
              const d = Math.abs(dy) < 1 ? `M${x1},${y} H${x - 8}` : `M${x1},${p.y} H${mx - r} Q${mx},${p.y} ${mx},${p.y + s * r} V${y - s * r} Q${mx},${y} ${mx + r},${y} H${x - 8}`;
              const faded = path.length > n.depth && !path.includes(n);
              return (
                <g key={n.id} opacity={faded ? 0.35 : 0.9}>
                  <path d={d} fill="none" stroke={n.color} strokeWidth="2" />
                  <path d={`M${x - 8},${y - 5} L${x},${y} L${x - 8},${y + 5} z`} fill={n.color} />
                </g>
              );
            })}
          </svg>
          {shown.map(({ n, x, y }) => {
            const h = heightOf(n);
            const faded = path.length > n.depth && !path.includes(n);
            const isPicked = picked === n;
            return (
              <button
                key={n.id}
                type="button"
                data-node={n.id}
                aria-expanded={n.children.length ? path.includes(n) : undefined}
                onClick={() => tap(n)}
                className="absolute flex items-center overflow-hidden rounded-xl border-2 text-left shadow-[0_8px_18px_-6px_rgba(0,0,0,0.6)] transition-opacity hover:!opacity-100"
                style={{
                  left: x,
                  top: y - h / 2,
                  width: CARD_W,
                  height: h,
                  opacity: faded ? 0.45 : 1,
                  background: n.person ? "#091e38" : n.color,
                  borderColor: isPicked ? "#fff" : n.color,
                }}
              >
                {n.person && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={n.person.photoUrl} alt="" draggable={false} className="h-full w-[66px] shrink-0 object-cover" />
                )}
                <span className="min-w-0 flex-1 px-3">
                  <span className={`block truncate text-[15px] font-bold leading-tight ${n.person ? "text-white" : "text-[#10233a]"}`}>{n.name}</span>
                  <span className="mt-0.5 block truncate text-[12px] font-semibold" style={{ color: n.person ? n.color : "rgba(16,35,58,.8)" }}>
                    {n.title}
                  </span>
                </span>
                {n.children.length > 0 && (
                  <ChevronRight className={`mr-2 h-5 w-5 shrink-0 ${n.person ? "text-white/70" : "text-[#10233a]"} ${path.includes(n) ? "rotate-180" : ""}`} />
                )}
              </button>
            );
          })}
        </div>

        {!picked && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] text-[#b3c7dc]" style={PANEL}>
            Tap the Director to start
          </p>
        )}
        <div className="absolute bottom-4 right-4 flex flex-col rounded-xl border p-1" style={PANEL} onPointerDown={(e) => e.stopPropagation()}>
          {([
            ["Zoom in", Plus, () => zoomButton(1.3)],
            ["Zoom out", Minus, () => zoomButton(1 / 1.3)],
            ["Back to the Director", Maximize2, () => (picked ? setPicked(null) : fit())],
          ] as const).map(([label, Icon, run]) => (
            <button key={label} type="button" aria-label={label} title={label} onClick={run} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b3c7dc] hover:bg-white/10 hover:text-white">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* ---- Right: details ---- */}
      <aside className="min-h-0 overflow-y-auto border-t p-4 lg:border-l lg:border-t-0" style={PANEL} aria-live="polite">
        {detail.parent && (
          <nav aria-label="Path" className="mb-3 flex flex-wrap items-center gap-1 text-[11.5px] text-[#7f9bb8]">
            {pathOf(detail).map((n, i) => (
              <span key={n.id} className="flex items-center gap-1">
                {i > 0 && "›"}
                <button type="button" onClick={() => pick(n)} className="rounded px-0.5 text-[#b3c7dc] hover:text-white">
                  {n.person ? n.name.split(" ")[0] : n.name}
                </button>
              </span>
            ))}
          </nav>
        )}
        {detail.person && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={detail.person.photoUrl} alt={detail.name} className="mb-3 h-28 w-28 rounded-xl border-2 object-cover" style={{ borderColor: detail.color }} />
        )}
        <p className="text-[12px] font-bold uppercase tracking-[0.12em]" style={{ color: detail.color }}>
          {detail.person ? detail.title : "Region"}
        </p>
        <h3 className="mt-1 text-xl font-bold leading-tight">{detail.name}</h3>
        {detail.person?.phone && (
          <a href={`tel:${detail.person.phone.replace(/\s/g, "")}`} className="mt-2 inline-flex items-center gap-2 text-[14px] text-[#b3c7dc] hover:text-white">
            <Phone className="h-4 w-4 text-[#f36f24]" /> {detail.person.phone}
          </a>
        )}
        {detail.children.length > 0 && (
          <>
            <p className="mt-3 text-[12px] text-[#7f9bb8]">{peopleUnder(detail)} people in this team</p>
            <ul className="mt-2 border-t border-white/10 pt-2">
              {detail.children.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => pick(c)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-white/10">
                    <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 text-[13.5px] leading-tight">
                      {c.name}
                      <small className="block text-[11.5px] text-[#7f9bb8]">{c.title}</small>
                    </span>
                    {c.children.length > 0 && <b className="text-[#b3c7dc]">{peopleUnder(c)}</b>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}
