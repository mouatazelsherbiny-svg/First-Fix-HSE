"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import OrgMap from "@/components/hseTeam/OrgMap";
import { useLanguage } from "@/context/LanguageContext";

export default function HseTeamPage() {
  return (
    <ProtectedRoute>
      <HseTeam />
    </ProtectedRoute>
  );
}

function HseTeam() {
  const { t } = useLanguage();
  return (
    <div>
      <PageTitle section={t.hseTeam.title} title="Organization Chart" />
      <OrgMap />
    </div>
  );
}
