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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/org-chart-poster.jpg"
        alt="First Fix HSE team"
        className="mx-auto mb-6 block h-auto w-full max-w-3xl rounded-2xl"
      />
      <OrgMap />
    </div>
  );
}
