"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import DailyKpiGrid from "@/components/reports/DailyKpiGrid";
import ObservationForm from "@/components/observations/ObservationForm";
import { useLanguage } from "@/context/LanguageContext";
import PageTitle from "@/components/PageTitle";
import ReportTabs, { type ReportTab } from "@/components/reports/ReportTabs";
import ReportsLanding from "@/components/reports/ReportsLanding";
import MonthlyLanding, { DailyLanding } from "@/components/reports/MonthlyLanding";
import FiccFormModal from "@/components/ficc/FiccFormModal";
import { useAuth } from "@/context/AuthContext";
import { useIncidents } from "@/context/IncidentsContext";
import type { FiccInput } from "@/types/incident";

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
  // New FICC: only for the people allowed to raise one (Rasha, Robert, admin).
  const canAddFicc = !!useAuth().user?.canAddFicc;
  const { submitFicc } = useIncidents();
  const [ficcOpen, setFiccOpen] = useState(false);
  const newFicc = canAddFicc ? (
    <button type="button" onClick={() => setFiccOpen(true)} className="btn-primary gap-2">
      + New FICC
    </button>
  ) : null;
  const ficcModal = ficcOpen ? (
    <FiccFormModal
      onClose={() => setFiccOpen(false)}
      onSubmit={async (values: FiccInput) => {
        await submitFicc(values);
      }}
    />
  ) : null;
  // "" = the landing page (cards + The Reports); a tab = the inner page.
  // Links can open an inner page directly: /reports?tab=monthly.
  const [tab, setTabState] = useState<ReportTab | "">("");
  useEffect(() => {
    const read = () => {
      const want = new URLSearchParams(window.location.search).get("tab") as ReportTab | null;
      setTabState(want && REPORT_TABS.includes(want) ? want : "");
      // "Edit" on a KPI record: straight to the daily KPI grid.
      if (new URLSearchParams(window.location.search).get("view") === "kpi") setDailyView("kpi");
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
  // Daily: the cards page, or the KPI entry grid (opened from its card).
  const [dailyView, setDailyView] = useState<"" | "kpi">("");



  if (!tab) {
    return (
      <div>
        <PageTitle section="First Fix" title="HSE Reporting">
          {newFicc}
        </PageTitle>
        <ReportsLanding onOpen={setTab} />
        {ficcModal}
      </div>
    );
  }

  return (
    <div>
      <PageTitle section={t.nav.reports} title="HSE Reporting">
        {newFicc}
      </PageTitle>
      {ficcModal}

      <button type="button" onClick={() => setTab("")} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-[#ff8a3d]">
        <ArrowLeft className="h-4 w-4" /> All Reports
      </button>

      <ReportTabs active={tab} onSelect={setTab} />

      {tab === "monthly" ? (
        <MonthlyLanding />
      ) : (
        <div>
          {dailyView === "kpi" ? (
            <>
              <button type="button" onClick={() => setDailyView("")} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-[#ff8a3d]">
                <ArrowLeft className="h-4 w-4" /> Daily Reports
              </button>
              <DailyKpiGrid />
            </>
          ) : (
            <DailyLanding onObservation={() => setAdding("observation")} onKpi={() => setDailyView("kpi")} onGood={() => setAdding("good")} />
          )}
          {adding && <ObservationForm key={adding} modal presetType={adding === "good" ? "Good Practice" : ""} onDone={() => setAdding("")} />}
        </div>
      )}
    </div>
  );
}
