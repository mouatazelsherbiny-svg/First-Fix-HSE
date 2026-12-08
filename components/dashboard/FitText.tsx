"use client";

/** Fills its space with text: picks the largest font size (px) at which the
 *  content still fits, so there is no empty area above or below. Sizes inside
 *  are in `em`. On phones (stacked layout) it uses a fixed size instead. */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

const MIN = 20;
const PHONE = 26;

export default function FitText({ children, max = 72 }: { children: ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const fit = useRef(() => {});
  fit.current = () => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(min-width: 768px)").matches) {
      el.style.fontSize = `${PHONE}px`;
      return;
    }
    let lo = MIN;
    let hi = max;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      el.style.fontSize = `${mid}px`;
      if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) lo = mid;
      else hi = mid - 1;
    }
    el.style.fontSize = `${lo}px`;
  };

  useLayoutEffect(() => fit.current());
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => fit.current());
    ro.observe(el);
    document.fonts?.ready.then(() => fit.current());
    return () => ro.disconnect();
  }, []);

  return (
    <div className="relative my-5 min-h-0 flex-1">
      <div ref={ref} className="flex flex-col justify-between gap-[0.5em] overflow-x-hidden md:absolute md:inset-0 md:overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
