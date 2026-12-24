"use client";

/** Phone app → Monthly: the four monthly checklists (a "REPORTS" page). */

import ProtectedRoute from "@/components/ProtectedRoute";
import { MobileReportsArt } from "@/components/mobile/MobileArt";

export default function MobileMonthlyMenu() {
  return (
    <ProtectedRoute hideProjectFilter>
      <MobileReportsArt page="monthly" />
    </ProtectedRoute>
  );
}
