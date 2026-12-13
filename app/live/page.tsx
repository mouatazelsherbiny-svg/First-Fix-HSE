"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import LiveScreen from "@/components/live/LiveScreen";
import { useAuth } from "@/context/AuthContext";

/** Live "Project City" screen for the office TV. Sign in once on the TV, then open /live. */
export default function LivePage() {
  return (
    <ProtectedRoute bare>
      <LiveOrNotice />
    </ProtectedRoute>
  );
}

/** The live screen shows every project, so only people who may see all projects get it. */
function LiveOrNotice() {
  const { user } = useAuth();
  if (user && !user.canViewAll)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0e14] p-6 text-center text-white">
        <div>
          <p className="text-xl font-bold">The Live Screen shows every project.</p>
          <p className="mt-2 text-white/60">Your account sees your own project only.</p>
          <a href="/dashboard" className="mt-5 inline-block rounded-xl bg-[#f36f24] px-5 py-2.5 font-bold">
            Back to the dashboard
          </a>
        </div>
      </div>
    );
  return <LiveScreen />;
}
