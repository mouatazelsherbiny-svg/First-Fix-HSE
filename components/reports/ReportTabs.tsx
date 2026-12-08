"use client";

/** Reports → the Daily / Monthly / Incident Report strip. The first two are parts
 *  of /reports; Incident Report is the IIR list, which shows the same strip. */

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

export type ReportTab = "daily" | "monthly";

export default function ReportTabs({ active, onSelect }: { active: ReportTab | "incident"; /** On /reports itself: switch without leaving the page. */ onSelect?: (tab: ReportTab) => void }) {
  const { t } = useLanguage();
  const tabs = [
    { key: "daily", label: t.reports.tabDaily, href: "/reports?tab=daily" },
    { key: "monthly", label: t.reports.tabMonthly, href: "/reports?tab=monthly" },
    { key: "incident", label: "Incident Report", href: "/iir?from=reports" },
  ] as const;

  return (
    <div className="mb-6 flex gap-1 border-b border-brand-border">
      {tabs.map(({ key, label, href }) => {
        const cls = `-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
          active === key ? "border-brand-orange text-brand-orange" : "border-transparent text-brand-grayDark hover:text-brand-black"
        }`;
        return onSelect && key !== "incident" ? (
          <button key={key} type="button" onClick={() => onSelect(key)} className={cls}>
            {label}
          </button>
        ) : (
          <Link key={key} href={href} aria-current={active === key ? "page" : undefined} className={cls}>
            {label}
          </Link>
        );
      })}
    </div>
  );
}
