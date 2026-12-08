"use client";

/**
 * The month filter every page with dated records shows next to its project
 * filter. A page narrows its rows with useMonthScoped(rows, dateOf) — that also
 * lists the months in the drop-down — and the page header (PageTitle etc.)
 * shows <PageMonthFilter />. Nothing shows on pages without dated records.
 * The choice belongs to the open page only; a link can preset it (?month=2026-11).
 */

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from "react";
import MonthFilter, { monthKey, monthOptions } from "@/components/table/MonthFilter";
import { inMobileApp } from "@/lib/mobileApp";

interface PageMonthValue {
  /** "2026-11", or "" for all months. */
  month: string;
  setMonth: (m: string) => void;
  months: string[];
  /** A page part on screen has dated records. */
  used: boolean;
  report: (id: string, months: string[] | null) => void;
}

const Ctx = createContext<PageMonthValue>({ month: "", setMonth: () => {}, months: [], used: false, report: () => {} });

export function PageMonthProvider({ children }: { children: React.ReactNode }) {
  const [month, setMonth] = useState("");
  const [sources, setSources] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("month") ?? "";
    if (/^\d{4}-\d{2}$/.test(preset)) setMonth(preset);
  }, []);

  const report = useCallback((id: string, months: string[] | null) => {
    setSources((prev) => {
      const next = { ...prev };
      if (months) next[id] = months;
      else delete next[id];
      return next;
    });
  }, []);

  const value = useMemo(() => {
    const all = new Set(Object.values(sources).flat());
    if (month) all.add(month); // the chosen month stays listed even when another filter empties it
    return { month, setMonth, months: Array.from(all).sort().reverse(), used: Object.keys(sources).length > 0, report };
  }, [month, sources, report]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSelectedMonth = () => useContext(Ctx).month;
export const useHasPageMonth = () => useContext(Ctx).used;

/** Lists these dates' months in the page's month filter. */
export function useReportMonths(dates: (string | null | undefined)[]) {
  const { report } = useContext(Ctx);
  const id = useId();
  const key = useMemo(() => monthOptions(dates).join(","), [dates]);
  useEffect(() => {
    report(id, key ? key.split(",") : []);
  }, [id, key, report]);
  useEffect(() => () => report(id, null), [id, report]);
}

/** `rows` narrowed to the chosen month. */
export function useMonthScoped<T>(rows: T[], dateOf: (row: T) => string | null | undefined): T[] {
  const month = useSelectedMonth();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useReportMonths(useMemo(() => rows.map(dateOf), [rows]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (month ? rows.filter((r) => monthKey(dateOf(r)) === month) : rows), [rows, month]);
}

export default function PageMonthFilter() {
  const { month, setMonth, months, used } = useContext(Ctx);
  const [mobile, setMobile] = useState(false);
  useEffect(() => setMobile(inMobileApp(window.location.pathname)), []);
  if (!used || mobile) return null;
  return <MonthFilter value={month} onChange={setMonth} months={months} />;
}
