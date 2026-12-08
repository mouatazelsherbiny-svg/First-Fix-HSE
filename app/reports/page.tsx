"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ChartColumn, Eye, Sparkles } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import DailyKpiGrid from "@/components/reports/DailyKpiGrid";
import ObservationForm from "@/components/observations/ObservationForm";
import PhotoCards from "@/components/PhotoCards";
import { useLanguage } from "@/context/LanguageContext";
import PageTitle from "@/components/PageTitle";
import ReportsLanding from "@/components/reports/ReportsLanding";
import MonthlyLanding from "@/components/reports/MonthlyLanding";

type ReportTab = "daily" | "monthly";
const REPORT_TABS: ReportTab[] = ["daily", "monthly"];

export default function ReportsPage() {
  return (
    <ProtectedRoute>
      <ReportsContent />
    </ProtectedRoute>
  );
}

function ReportsContent() {
  const { t } = useLanguage();
  // "" = the landing page (cards + The Reports); a tab = the inner page.
  // Links can open an inner page directly: /reports?tab=monthly.
  const [tab, setTabState] = useState<ReportTab | "">("");
  useEffect(() => {
    const read = () => {
      const want = new URLSearchParams(window.location.search).get("tab") as ReportTab | null;
      setTabState(want && REPORT_TABS.includes(want) ? want : "");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const setTab = (next: ReportTab | "") => {
    setTabState(next);
    window.history.pushState(null, "", next ? `/reports?tab=${next}` : "/reports");
    window.scrollTo({ top: 0 });
  };
  // Observation / Good Practice open as a pop-up (like PMV → Asset Register); KPI stays on the page.
  const [adding, setAdding] = useState<"" | "observation" | "good">("");

  const DAILY_VIEWS = [
    { key: "observation" as const, label: t.list.newBtn.replace(/^\+\s*/, ""), icon: Eye, color: "#f36f24" },
    { key: "kpi" as const, label: "KPI", icon: ChartColumn, color: "#4f8fd6" },
    { key: "good" as const, label: t.list.goodPracticeBtn.replace(/^\+\s*/, ""), icon: Sparkles, color: "#22c55e" },
  ];


  const TABS: { key: ReportTab; label: string }[] = [
    { key: "daily", label: t.reports.tabDaily },
    { key: "monthly", label: t.reports.tabMonthly },
  ];

  if (!tab) {
    return (
      <div>
        <PageTitle section="First Fix" title="HSE Reporting" />
        <ReportsLanding onOpen={setTab} />
      </div>
    );
  }

  return (
    <div>
      <PageTitle section={t.nav.reports} title="HSE Reporting" />

      <button type="button" onClick={() => setTab("")} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-[#ff8a3d]">
        <ArrowLeft className="h-4 w-4" /> All Reports
      </button>

      <div className="mb-6 flex gap-1 border-b border-brand-border">
        {TABS.map((tabItem) => (
          <button
            key={tabItem.key}
            type="button"
            onClick={() => setTab(tabItem.key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === tabItem.key
                ? "border-brand-orange text-brand-orange"
                : "border-transparent text-brand-grayDark hover:text-brand-black"
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {tab === "monthly" ? (
        <MonthlyLanding />
      ) : (
        <div>
          <PhotoCards
            className="mb-5"
            items={DAILY_VIEWS.map((v) => ({
              key: v.key,
              label: v.label,
              icon: v.icon,
              color: v.color,
              active: v.key === "kpi" ? !adding : adding === v.key,
              onClick: () => setAdding(v.key === "kpi" ? "" : v.key),
            }))}
          />
          <DailyKpiGrid />
          {adding && <ObservationForm key={adding} modal presetType={adding === "good" ? "Good Practice" : ""} onDone={() => setAdding("")} />}
        </div>
      )}
    </div>
  );
}
