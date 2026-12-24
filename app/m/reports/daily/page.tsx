"use client";

/** Phone app → Daily: Observations, KPI and Good Practice (a "REPORTS" page). */

import ProtectedRoute from "@/components/ProtectedRoute";
import { MobileReportsArt } from "@/components/mobile/MobileArt";

export default function MobileDailyMenu() {
  return (
    <ProtectedRoute hideProjectFilter>
      <MobileReportsArt page="daily" />
    </ProtectedRoute>
  );
}
