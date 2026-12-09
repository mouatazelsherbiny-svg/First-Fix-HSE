"use client";

/**
 * A full-size "HSE News" style card shown over the home page (the page stays
 * visible, blurred, behind it). Used for Latest Incidents (FICC), HSE News and
 * Good Practices: text on the left, photo on the right, 1 of N with
 * previous / next, dots, Esc / ← → keys, and ✕ to close.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, CircleAlert, X, type LucideIcon } from "lucide-react";

export interface SlideMeta {
  icon: LucideIcon;
  label: string;
  value: string;
}

export interface SlideItem {
  id: string;
  /** Title lines (each on its own line). */
  title: string[];
  description?: string;
  /** Extra plain lines under the description (e.g. HSE News lines). */
  lines?: string[];
  meta?: SlideMeta[];
  /** Italic line at the bottom, after a divider (e.g. "Investigation Commenced"). */
  status?: string;
  photo?: string | null;
  /** CSS object-position for the photo. */
  position?: string;
  /** Shown centred on a dark panel when there is no photo. */
  fallbackImage?: string | null;
}

export default function SlideModal({
  kicker,
  items,
  start,
  onClose,
  photoLeft = false,
}: {
  kicker: string;
  items: SlideItem[];
  start: number;
  onClose: () => void;
  /** HSE News: photo on the left, and the text on the right fills its column. */
  photoLeft?: boolean;
}) {
  const [index, setIndex] = useState(start);
  const n = items.length;
  const go = useCallback((k: number) => setIndex(((k % n) + n) % n), [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, index, onClose]);

  if (n === 0 || typeof document === "undefined") return null;
  const s = items[Math.min(index, n - 1)];
  const long = s.title.join(" ").length > 70;
  const roundBtn = "flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20";

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-[22px] border border-white/10 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] md:h-[min(620px,88vh)] md:flex-row ${photoLeft ? "rtl:md:flex-row-reverse" : ""}`}
        style={{ background: "#0d0f14" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Text */}
        <div className={`order-2 flex min-h-0 flex-col overflow-y-auto p-6 md:w-[40%] md:shrink-0 ${photoLeft ? "md:p-7" : "md:order-1 md:p-9"}`} style={{ background: "linear-gradient(180deg, #14171f 0%, #0d0f14 100%)" }}>
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2.5 text-sm font-extrabold uppercase tracking-[0.16em] text-white">
              <span className="h-5 w-1.5 rounded bg-brand-orange" />
              {kicker}
            </p>
            <div className="flex items-center gap-2">
              {n > 1 && (
                <span className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-bold text-white">
                  {index + 1} of {n}
                </span>
              )}
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* HSE News: one readable size for every item, whatever the length of its title. */}
          {photoLeft ? (
          <div key={s.id} className="flex flex-1 flex-col justify-center gap-4 py-5">
            <h2 className="text-2xl font-extrabold leading-tight text-white xl:text-[28px]">
              {s.title.map((t, k) => (
                <span key={k} className="block">
                  {t}
                </span>
              ))}
            </h2>
            <span className="h-1.5 w-16 shrink-0 rounded bg-brand-orange" />
            {s.description && <p className="text-base xl:text-lg font-medium leading-snug text-white/85">{s.description}</p>}
            {s.lines && s.lines.length > 0 && (
              <div className="space-y-1.5">
                {s.lines.map((l, k) => (
                  <p key={k} className="text-base xl:text-lg font-medium leading-snug text-white/85">
                    {l}
                  </p>
                ))}
              </div>
            )}
            {s.meta && s.meta.length > 0 && (
              <ul className="space-y-2.5">
                {s.meta.map((m) => (
                  <li key={m.label} className="flex items-center gap-3 text-base text-white/90">
                    <m.icon className="h-6 w-6 shrink-0 text-brand-orange" strokeWidth={1.8} />
                    <span>
                      <b className="font-bold text-white">{m.label}:</b> {m.value}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {s.status && (
              <p className="flex items-center gap-3 border-t border-white/10 pt-4 text-base font-bold italic text-white">
                <CircleAlert className="h-6 w-6 shrink-0 text-brand-orange" strokeWidth={1.8} />
                {s.status}
              </p>
            )}
          </div>
          ) : (
          <div key={s.id} className="flex flex-1 flex-col justify-center py-6">
            <h2 className={`font-extrabold leading-[1.1] text-white ${long ? "text-2xl xl:text-3xl" : "text-3xl xl:text-[40px]"}`}>
              {s.title.map((t, k) => (
                <span key={k} className="block">
                  {t}
                </span>
              ))}
            </h2>
            <span className="mt-5 h-1.5 w-16 rounded bg-brand-orange" />
            {s.description && <p className="mt-5 text-base font-medium leading-relaxed text-white/85 xl:text-lg">{s.description}</p>}
            {s.lines && s.lines.length > 0 && (
              <div className="mt-5 space-y-1.5">
                {s.lines.map((l, k) => (
                  <p key={k} className="text-base font-medium leading-snug text-white/85 xl:text-lg">
                    {l}
                  </p>
                ))}
              </div>
            )}
            {s.meta && s.meta.length > 0 && (
              <ul className="mt-6 space-y-3">
                {s.meta.map((m) => (
                  <li key={m.label} className="flex items-center gap-3 text-base text-white/90">
                    <m.icon className="h-6 w-6 shrink-0 text-brand-orange" strokeWidth={1.8} />
                    <span>
                      <b className="font-bold text-white">{m.label}:</b> {m.value}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {s.status && (
              <p className="mt-6 flex items-center gap-3 border-t border-white/10 pt-5 text-base font-bold italic text-white">
                <CircleAlert className="h-6 w-6 shrink-0 text-brand-orange" strokeWidth={1.8} />
                {s.status}
              </p>
            )}
          </div>
          )}

          {n > 1 && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {items.map((it, k) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => go(k)}
                    aria-label={`Item ${k + 1}`}
                    className={`h-2 rounded-full transition-all ${k === index ? "w-7 bg-brand-orange" : "w-2 bg-white/30 hover:bg-white/60"}`}
                  />
                ))}
              </div>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => go(index - 1)} aria-label="Previous" className={roundBtn}>
                  <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
                </button>
                <button type="button" onClick={() => go(index + 1)} aria-label="Next" className={roundBtn}>
                  <ChevronRight className="h-5 w-5 rtl:rotate-180" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Photo */}
        <div className={`relative order-1 min-h-[16rem] flex-1 overflow-hidden md:m-3 md:rounded-2xl ${photoLeft ? "" : "md:order-2"}`}>
          {s.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.id} src={s.photo} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: s.position ?? "center" }} />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/[0.04]">
              {s.fallbackImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.fallbackImage} alt="" className="h-40 w-40 object-contain opacity-90" />
              ) : (
                <CircleAlert className="h-24 w-24 text-brand-orange/70" strokeWidth={1.2} />
              )}
              <p className="text-sm font-medium text-white/45">No site photo attached</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
