"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import LiveScreen from "@/components/live/LiveScreen";

/** Live "Project City" screen for the office TV. Sign in once on the TV, then open /live. */
export default function LivePage() {
  return (
    <ProtectedRoute bare>
      <LiveScreen />
    </ProtectedRoute>
  );
}
