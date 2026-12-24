"use client";

/** Phone app → Incident: the Incident Investigation Report (a "REPORTS" page). */

import ProtectedRoute from "@/components/ProtectedRoute";
import { MobileReportsArt } from "@/components/mobile/MobileArt";

export default function MobileIncidentMenu() {
  return (
    <ProtectedRoute hideProjectFilter>
      <MobileReportsArt page="incident" />
    </ProtectedRoute>
  );
}
