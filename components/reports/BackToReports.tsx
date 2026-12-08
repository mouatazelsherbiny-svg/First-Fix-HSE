"use client";

/**
 * "← Reports Dashboard": shown on a list page opened from a card on the
 * Reports landing page (/reports), whose links carry ?from=reports.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

export function useFromReports() {
  const [from, setFrom] = useState(false);
  useEffect(() => {
    setFrom(new URLSearchParams(window.location.search).get("from") === "reports");
  }, []);
  return from;
}

export default function BackToReports({ className = "" }: { className?: string }) {
  const from = useFromReports();
  if (!from) return null;
  return (
    <Link
      href="/reports"
      className={`mb-4 inline-flex items-center gap-2 rounded-xl border border-[#ff6a13]/60 bg-[#ff6a13]/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-[#ff6a13]/25 ${className}`}
    >
      <LayoutDashboard className="h-4 w-4 text-[#ff8a3d]" /> Reports Dashboard
    </Link>
  );
}

/** The ?type= preset a Reports card passes (e.g. "Good Practice", "safetyHealth"). */
export function presetFromUrl(name: string): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(name) ?? "";
}
