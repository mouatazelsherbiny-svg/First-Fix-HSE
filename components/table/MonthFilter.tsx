"use client";

/**
 * "All Months" drop-down above a table: lists the months that have records
 * (newest first, e.g. "Nov 2026") and narrows the table to one month.
 */

import { createContext, useContext } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";

const LABEL = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-11" for a date / ISO string; "" when it can't be read. */
export function monthKey(value: string | null | undefined): string {
  if (!value) return "";
  // Plain dates ("2026-11-24") as written; timestamps by the local month, as the tables show them.
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(value);
  if (m) return `${m[1]}-${m[2]}`;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthOptions(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.map(monthKey).filter(Boolean))).sort().reverse();
}

export default function MonthFilter({ value, onChange, months }: { value: string; onChange: (v: string) => void; months: string[] }) {
  return (
    <label className="relative flex items-center">
      <span className="sr-only">Month</span>
      <CalendarDays className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#f36f24]" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none rounded-full border bg-black/40 py-1.5 pe-8 ps-8 text-sm text-white outline-none [color-scheme:dark] focus:border-[#f36f24] ${
          value ? "border-[#f36f24] font-semibold" : "border-white/15"
        }`}
      >
        <option value="" style={{ backgroundColor: "#000", color: "#fff" }}>
          All Months
        </option>
        {months.map((m) => (
          <option key={m} value={m} style={{ backgroundColor: "#000", color: "#fff" }}>
            {LABEL.format(new Date(`${m}-01T00:00:00Z`))}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2.5 h-4 w-4 text-white/80" />
    </label>
  );
}

/** A page-wide month choice (e.g. Incidents → its charts and the FICC table below). "" = all months. */
export const PageMonthContext = createContext("");
export const usePageMonth = () => useContext(PageMonthContext);
