"use client";

/**
 * A rounded box in SVG that grows to fit its text: the text is measured once
 * drawn, so nothing ever spills outside the box (names, counts, bubbles).
 * Centred on (0, 0) unless `align` says otherwise.
 */

import { useLayoutEffect, useRef, useState } from "react";

export function FitPill({
  children,
  height,
  fontSize,
  fontWeight = 700,
  padX = 16,
  fill = "#0b1220",
  stroke,
  strokeWidth = 1.5,
  opacity = 0.92,
  textFill = "#fff",
  y = 0,
  minWidth = 0,
  textY,
  className,
}: {
  children: React.ReactNode;
  height: number;
  fontSize: number;
  fontWeight?: number;
  padX?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  textFill?: string;
  y?: number;
  minWidth?: number;
  textY?: number;
  className?: string;
}) {
  const ref = useRef<SVGTextElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    const measure = () => {
      try {
        const bw = t.getBBox().width;
        if (bw && Math.abs(bw - w) > 0.5) setW(bw);
      } catch {
        /* not rendered yet */
      }
    };
    measure();
    // Web fonts can arrive after the first paint.
    document.fonts?.ready.then(measure).catch(() => undefined);
  });
  const width = Math.max(minWidth, (w || 0) + padX * 2);
  return (
    <g className={className}>
      <rect x={-width / 2} y={y - height / 2} width={width} height={height} rx={height / 2} fill={fill} opacity={opacity} stroke={stroke} strokeWidth={stroke ? strokeWidth : 0} />
      <text ref={ref} textAnchor="middle" y={textY ?? y + fontSize * 0.35} fontSize={fontSize} fontWeight={fontWeight} fill={textFill} style={{ visibility: w ? "visible" : "hidden" }}>
        {children}
      </text>
    </g>
  );
}
