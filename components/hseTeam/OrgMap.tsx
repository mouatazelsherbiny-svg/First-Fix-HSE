"use client";

/**
 * HSE Team → Organization Chart: a top-down map in the app's own dark / orange
 * look. It opens on the HSSE Director; a tap — or zooming in — opens the next
 * level under him (his team → regions → each project's person), and tapping
 * again or zooming out folds it back. Drag to move, search for a name, details
 * on the right. What was open before shrinks, so the newest level stands out.
 * People come from lib/orgChart.ts.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, FolderOpen, Mail, MapPin, Maximize2, Minus, Phone, Plus, Search, UsersRound, type LucideIcon } from "lucide-react";
import { SEARCH_INPUT } from "@/components/charts/InjuryStyle";
import { DIRECTOR_REPORTS, HSE_DIRECTOR, REGIONAL_HSEM_ID, REGIONAL_TEAM, type OrgPerson } from "@/lib/orgChart";

interface Node {
  id: string;
  name: string;
  title: string;
  person?: OrgPerson;
  depth: number;
  parent: Node | null;
  children: Node[];
}

const REGION_ORDER = ["Shura Island", "Amaala Projects", "Riyadh", "Jeddah / Makkah", "Madinah"];
const LEVELS = ["HSSE Director", "Director's team", "Regions", "Projects"];

const ORANGE = "#f36f24";
const CARD_W = 226;
const CARD_H = 72;
const REGION_H = 58;
const GAP_X = 18;
/** Space between a level and the one under it (the connector lines). */
const GAP_Y = 60;
const ROW_GAP = 40;
/** A long level (e.g. Riyadh's ten projects) wraps into rows of five; two on phones. */
const PER_ROW = 5;
const PER_ROW_PHONE = 2;

/** Same look as the cards on the other pages. */
const PANEL = "rounded-2xl border border-white/[0.08] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]";
const PANEL_BG: React.CSSProperties = { background: "linear-gradient(160deg, #1a1a1d 0%, #121214 100%)" };

const heightOf = (n: Node) => (n.person ? CARD_H : REGION_H);

function buildTree(): Node {
  const make = (id: string, name: string, title: string, parent: Node | null, person?: OrgPerson): Node => {
    const n: Node = { id, name, title, parent, person, depth: parent ? parent.depth + 1 : 0, children: [] };
    parent?.children.push(n);
    return n;
  };
  const of = (p: OrgPerson, parent: Node | null) => make(p.id, p.name, p.title, parent, p);
  const root = of(HSE_DIRECTOR, null);
  // The Regional HSEM in the middle, so his regions open under the Director.
  const reports = DIRECTOR_REPORTS.filter((p) => p.id !== REGIONAL_HSEM_ID);
  const lead = DIRECTOR_REPORTS.find((p) => p.id === REGIONAL_HSEM_ID);
  if (lead) reports.splice(Math.floor(reports.length / 2), 0, lead);
  reports.forEach((p) => of(p, root));
  const regional = root.children.find((n) => n.id === REGIONAL_HSEM_ID);
  if (regional) {
    REGIONAL_TEAM.filter((p) => !p.group).forEach((p) => of(p, regional));
    const rank = (g: string) => REGION_ORDER.indexOf(g) + 1 || 99;
    Array.from(new Set(REGIONAL_TEAM.flatMap((p) => (p.group ? [p.group] : []))))
      .sort((a, b) => rank(a) - rank(b))
      .forEach((g) => {
        const people = REGIONAL_TEAM.filter((p) => p.group === g);
        const region = make(`region:${g}`, g, `${people.length} ${people.length === 1 ? "project" : "projects"}`, regional);
        people.forEach((p) => of(p, region));
      });
  }
  return root;
}

const pathOf = (n: Node): Node[] => (n.parent ? [...pathOf(n.parent), n] : [n]);
const descendants = (n: Node): Node[] => n.children.flatMap((c) => [c, ...descendants(c)]);
const peopleUnder = (n: Node) => descendants(n).filter((d) => d.person).length;

interface Place {
  n: Node;
  /** Centre of the card, left to right. */
  x: number;
  /** Top of the card. */
  y: number;
  /** Size: 1 for the level just opened, smaller for the ones above it. */
  s: number;
}

/** Card sizes by how many levels above the newest one they are: [on the open branch, the rest]. */
const SIZES: [number, number][] = [
  [1, 1],
  [0.92, 0.6],
  [0.72, 0.5],
  [0.62, 0.45],
];

/** Where everything showing sits: the Director, then one level per node on `path`, centred under it. */
function layout(root: Node, path: Node[], perRow: number) {
  const parents = path.filter((p) => p.children.length);
  const sizeOf = (n: Node) => {
    const [open, rest] = SIZES[Math.min(parents.length - n.depth, SIZES.length - 1)];
    return path.includes(n) ? open : rest;
  };
  const pos = new Map<string, Place>([[root.id, { n: root, x: 0, y: 0, s: sizeOf(root) }]]);
  let y = CARD_H * sizeOf(root) + GAP_Y;
  for (const p of parents) {
    const cx = perRow === PER_ROW ? pos.get(p.id)!.x : 0;
    for (let r = 0; r < p.children.length; r += perRow) {
      const row = p.children.slice(r, r + perRow);
      const width = row.reduce((w, n) => w + CARD_W * sizeOf(n), 0) + GAP_X * (row.length - 1);
      const height = Math.max(...row.map((n) => heightOf(n) * sizeOf(n)));
      let left = cx - width / 2;
      row.forEach((n) => {
        const k = sizeOf(n);
        pos.set(n.id, { n, x: left + (CARD_W * k) / 2, y: y + (height - heightOf(n) * k) / 2, s: k });
        left += CARD_W * k + GAP_X;
      });
      y += height + ROW_GAP;
    }
    y += GAP_Y - ROW_GAP;
  }
  return pos;
}

interface View {
  x: number;
  y: number;
  k: number;
}

const clampK = (k: number) => Math.min(2.2, Math.max(0.25, k));

export default function OrgMap() {
  const root = useMemo(buildTree, []);
  const all = useMemo(() => [root, ...descendants(root)], [root]);
  // The picked node: it and the nodes above it are open. null = the Director alone.
  const [picked, setPicked] = useState<Node | null>(null);
  const [query, setQuery] = useState("");

  const path = useMemo(() => (picked ? pathOf(picked) : []), [picked]);
  const [perRow, setPerRow] = useState(PER_ROW);
  const pos = useMemo(() => layout(root, path, perRow), [root, path, perRow]);
  const shown = Array.from(pos.values());

  // ---- Pan & zoom ----
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [gliding, setGliding] = useState(false);

  // The zoom the map last settled at; zooming clearly past it opens / folds a level.
  const landK = useRef(1);
  const viewRef = useRef(view);
  viewRef.current = view;

  /** Glide so everything open is in view (a big chart on a small screen: the opened level). */
  const fit = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const W = el.clientWidth;
    const H = el.clientHeight;
    if (!W || !H) return;
    const bounds = (at: Place[]) => {
      const x0 = Math.min(...at.map((p) => p.x - (CARD_W * p.s) / 2));
      const x1 = Math.max(...at.map((p) => p.x + (CARD_W * p.s) / 2));
      const y0 = Math.min(...at.map((p) => p.y));
      const y1 = Math.max(...at.map((p) => p.y + heightOf(p.n) * p.s));
      const k = Math.min(1.15, (W - (W < 640 ? 32 : 130)) / (x1 - x0), (H - 120) / (y1 - y0));
      return { x0, x1, y0, y1, k };
    };
    let b = bounds(Array.from(pos.values()));
    if (b.k < 0.55 && picked) {
      const near = [picked, ...(picked.children.length ? picked.children : picked.parent?.children ?? [])];
      b = bounds(near.map((n) => pos.get(n.id)!));
    }
    const k = clampK(b.k);
    landK.current = k;
    setGliding(true);
    // Centred, below the level steps at the top of the map.
    setView({ k, x: W / 2 - (k * (b.x0 + b.x1)) / 2, y: 64 + (H - 120) / 2 - (k * (b.y0 + b.y1)) / 2 });
  }, [picked, pos]);

  useEffect(() => {
    fit();
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setPerRow(el.clientWidth < 640 ? PER_ROW_PHONE : PER_ROW);
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  // Zooming: in opens the branch nearest the pointer (the next level, or another
  // branch instead of the one that was open), out folds the last one. Once there is nothing left to open it is an ordinary zoom.
  const busyUntil = useRef(0);
  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      if (Date.now() < busyUntil.current) return; // a level is still opening
      const v = viewRef.current;
      // The Director alone never shrinks away to nothing.
      const k = Math.max(clampK(v.k * factor), picked ? 0 : landK.current * 0.85);
      const step = (next: Node | null) => {
        busyUntil.current = Date.now() + 700;
        setPicked(next);
      };
      if (k > landK.current * 1.18 && factor > 1) {
        const dist = (n: Node) => {
          const p = pos.get(n.id)!;
          return Math.hypot(v.x + p.x * v.k - cx, v.y + (p.y + (heightOf(n) * p.s) / 2) * v.k - cy);
        };
        const nearest = (list: Node[]) => list.reduce((a, b) => (dist(b) < dist(a) ? b : a));
        const under = nearest(Array.from(pos.values()).map((p) => p.n));
        const open = picked ? pathOf(picked) : [];
        // Pointing at (or nearest to) a closed branch: that one.
        if (under.children.length && !open.includes(under)) return step(under);
        // Otherwise the next level of the open branch.
        const next = picked ? picked.children.filter((c) => c.children.length) : [root];
        if (next.length) return step(nearest(next));
      }
      if (k < landK.current / 1.18 && factor < 1 && picked) return step(picked.parent);
      const next = { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
      viewRef.current = next;
      setView(next);
    },
    [picked, pos, root]
  );

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Date.now() < busyUntil.current) return;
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
    if (Date.now() >= busyUntil.current) setGliding(false);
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
  const results = q ? all.filter((n) => [n.name, n.title, n.person?.phone ?? "", n.person?.email ?? "", n.parent?.name ?? ""].some((v) => v.toLowerCase().includes(q))).slice(0, 8) : [];

  const detail = picked ?? root;
  const level = picked ? Math.min(picked.depth + (picked.children.length ? 1 : 0), LEVELS.length - 1) : 0;

  const stats: [number, string, LucideIcon][] = [
    [all.filter((n) => n.person).length, "People", UsersRound],
    [all.filter((n) => !n.person).length, "Regions", MapPin],
    [REGIONAL_TEAM.length, "Projects", FolderOpen],
  ];

  return (
    <div dir="ltr" className="text-white">
      {/* ---- Figures + search ---- */}
      <div className="mb-4 grid grid-cols-3 gap-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)] lg:gap-4">
        {stats.map(([v, l, Icon]) => (
          <div key={l} className={`${PANEL} flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5`} style={PANEL_BG}>
            <Icon className="hidden h-8 w-8 shrink-0 text-white/75 sm:block" strokeWidth={1.4} />
            <div>
              <p className="text-2xl font-bold leading-none tabular-nums sm:text-[28px]">{v}</p>
              <p className="mt-1 text-xs font-medium text-white/70 sm:text-sm">{l}</p>
            </div>
          </div>
        ))}
        <div className={`${PANEL} relative col-span-3 flex items-center px-4 py-3 lg:col-span-1`} style={PANEL_BG}>
          <label className="relative w-full">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a name or project…" className={SEARCH_INPUT} />
          </label>
          {q && (
            <ul className="absolute inset-x-4 top-full z-30 -mt-1 rounded-xl border border-white/15 bg-[#18181b] p-1 shadow-2xl">
              {results.length === 0 && <li className="px-3 py-2 text-sm text-white/55">No match</li>}
              {results.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => pick(n)} className="block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-white/10">
                    {n.name}
                    <small className="block text-xs text-white/55">{n.title}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:h-[max(540px,calc(100vh-17rem))] xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* ---- The chart ---- */}
        <div
          ref={stage}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onPointerLeave={onPointerEnd}
          className={`${PANEL} relative h-[68vh] min-w-0 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing xl:h-auto`}
          style={{ background: "radial-gradient(700px 360px at 50% 0%, rgba(243,111,36,0.12), transparent 70%), linear-gradient(160deg, #18181b 0%, #0f0f11 100%)" }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transition: gliding ? "transform .6s cubic-bezier(.4,0,.2,1)" : undefined }}
          >
            {/* Lines: down from the parent, along a bar, down into each card. */}
            <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
              {shown.map(({ n, x, y, s: size }) => {
                const p = n.parent && pos.get(n.parent.id);
                if (!p) return null;
                // the level's bar, the same height for small and big cards
                const bar = Math.min(...shown.filter((o) => o.n.parent === n.parent && o.y < y + (heightOf(n) * size) / 2 && o.y + heightOf(o.n) * o.s > y).map((o) => o.y)) - ROW_GAP / 2;
                const top = p.y + heightOf(p.n) * p.s;
                const s = Math.sign(x - p.x);
                const r = Math.min(10, Math.abs(x - p.x) / 2);
                const onPath = path.includes(n);
                const d = `M${p.x},${top} V${bar - (s ? r : 0)}${s ? ` Q${p.x},${bar} ${p.x + s * r},${bar} H${x - s * r} Q${x},${bar} ${x},${bar + r}` : ""} V${y}`;
                return <path key={n.id} d={d} fill="none" stroke={ORANGE} strokeWidth={onPath ? 2.5 : 1.8} opacity={onPath ? 1 : 0.5} />;
              })}
            </svg>
            {shown.map(({ n, x, y, s: size }) => {
              const h = heightOf(n);
              const open = path.includes(n);
              const faded = path.length > n.depth && !open;
              return (
                <button
                  key={n.id}
                  type="button"
                  data-node={n.id}
                  aria-expanded={n.children.length ? open : undefined}
                  onClick={() => tap(n)}
                  className={`absolute flex items-center overflow-hidden rounded-xl border text-left transition-[left,top,transform,border-color,box-shadow,filter] duration-500 hover:border-[#f36f24] ${
                    open ? "border-[#f36f24] shadow-[0_0_18px_rgba(243,111,36,0.45)]" : "border-white/15 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.9)]"
                  }`}
                  style={{
                    left: x - CARD_W / 2,
                    top: y,
                    width: CARD_W,
                    height: h,
                    transform: `scale(${size})`,
                    transformOrigin: "top center",
                    filter: faded ? "brightness(0.65)" : undefined,
                    background: n.person ? "linear-gradient(160deg, #222226 0%, #161618 100%)" : "linear-gradient(180deg, #ff8a3d, #e2551a)",
                    animation: "orgIn .35s ease-out",
                  }}
                >
                  {n.person && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.person.photoUrl} alt="" draggable={false} className="h-full w-16 shrink-0 object-cover" />
                  )}
                  <span className={`min-w-0 flex-1 px-3 ${n.person ? "" : "text-center"}`}>
                    <span className="block truncate text-[14.5px] font-bold leading-tight text-white">{n.name}</span>
                    <span className={`mt-1 block truncate text-xs font-semibold ${n.person ? "text-[#ff8a3d]" : "text-white/85"}`}>{n.title}</span>
                  </span>
                  {n.children.length > 0 && <ChevronDown className={`mr-2 h-4 w-4 shrink-0 text-white/80 transition-transform ${open ? "rotate-180" : ""}`} />}
                </button>
              );
            })}
          </div>

          {/* Level steps */}
          <ol className="pointer-events-none absolute left-4 right-4 top-4 flex flex-wrap gap-1.5">
            {LEVELS.map((l, i) => (
              <li
                key={l}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  i === level ? "bg-[#f36f24] text-white shadow-[0_0_14px_rgba(243,111,36,0.55)]" : i < level ? "bg-white/15 text-white/85" : "bg-white/[0.06] text-white/45"
                }`}
              >
                {l}
              </li>
            ))}
          </ol>
          <p className="pointer-events-none absolute bottom-4 left-4 right-20 text-xs text-white/50">Tap a card or zoom in to open the next level · zoom out to go back</p>
          <div className="absolute bottom-4 right-4 flex flex-col rounded-xl border border-white/10 bg-[#18181b] p-1" onPointerDown={(e) => e.stopPropagation()}>
            {([
              ["Zoom in", Plus, () => zoomButton(1.25)],
              ["Zoom out", Minus, () => zoomButton(1 / 1.25)],
              ["Back to the Director", Maximize2, () => (picked ? setPicked(null) : fit())],
            ] as const).map(([label, Icon, run]) => (
              <button key={label} type="button" aria-label={label} title={label} onClick={run} className="flex h-9 w-9 items-center justify-center rounded-lg text-white/75 hover:bg-[#f36f24] hover:text-white">
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>

        {/* ---- Details ---- */}
        <aside className={`${PANEL} min-h-0 overflow-y-auto p-5`} style={PANEL_BG} aria-live="polite">
          {detail.parent && (
            <nav aria-label="Path" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-white/45">
              {pathOf(detail).map((n, i) => (
                <span key={n.id} className="flex items-center gap-1">
                  {i > 0 && "›"}
                  <button type="button" onClick={() => pick(n)} className="rounded px-0.5 text-white/70 hover:text-[#ff8a3d]">
                    {n.person ? n.name.split(" ")[0] : n.name}
                  </button>
                </span>
              ))}
            </nav>
          )}
          {detail.person && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={detail.person.photoUrl} alt={detail.name} className="mb-3 h-28 w-28 rounded-xl border-2 border-[#f36f24] object-cover" />
          )}
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#ff7a2f]">{detail.person ? detail.title : "Region"}</p>
          <h3 className="mt-1 text-xl font-bold leading-tight">{detail.name}</h3>
          {detail.person?.phone && (
            <a href={`tel:${detail.person.phone.replace(/\s/g, "")}`} className="mt-2 inline-flex items-center gap-2 text-sm text-white/80 hover:text-white">
              <Phone className="h-4 w-4 text-[#f36f24]" /> {detail.person.phone}
            </a>
          )}
          {detail.person?.email && (
            <a href={`mailto:${detail.person.email}`} className="mt-1.5 flex items-center gap-2 break-all text-sm text-white/80 hover:text-white">
              <Mail className="h-4 w-4 shrink-0 text-[#f36f24]" /> {detail.person.email}
            </a>
          )}
          {detail.children.length > 0 && (
            <>
              <p className="mt-3 text-xs text-white/55">{peopleUnder(detail)} people in this team</p>
              <ul className="mt-2 border-t border-white/10 pt-2">
                {detail.children.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => pick(c)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.06]">
                      <i className="h-2 w-2 shrink-0 rounded-full bg-[#f36f24]" />
                      <span className="min-w-0 flex-1 text-sm leading-tight">
                        {c.name}
                        <small className="block text-xs text-white/55">{c.title}</small>
                      </span>
                      {c.children.length > 0 && <b className="text-[#ff8a3d]">{peopleUnder(c)}</b>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
      <style jsx global>{`
        @keyframes orgIn {
          from {
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
