"use client";

/**
 * Phone app home (after signing in). The page itself is drawn in
 * MobileArt.tsx; this file adds what opens from it (menu, notifications,
 * projects, profile).
 */

import { useState } from "react";
import { Check, Download, LogOut } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { MobileHomeArt } from "@/components/mobile/MobileArt";
import { MobileDrawer, NotificationsSheet, Sheet, useMobileNotifications, useSignOut } from "@/components/mobile/MobileUi";
import { useAuth } from "@/context/AuthContext";
import { useProjectFilter } from "@/context/ProjectFilterContext";
import { useInstall } from "@/lib/useInstall";

export default function MobileHomePage() {
  return (
    <ProtectedRoute hideProjectFilter>
      <MobileHome />
    </ProtectedRoute>
  );
}

function MobileHome() {
  const { user } = useAuth();
  const { project, setProject, projects } = useProjectFilter();
  const install = useInstall();
  const signOut = useSignOut();
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState<"" | "projects" | "profile" | "bell">("");

  const notifications = useMobileNotifications();

  return (
    <>
      <MobileHomeArt
        project={project}
        count={notifications.length}
        onMenu={() => setDrawer(true)}
        onBell={() => setSheet("bell")}
        onProfile={() => setSheet("profile")}
        onProjects={() => setSheet("projects")}
      />

      {sheet === "bell" && <NotificationsSheet items={notifications} onClose={() => setSheet("")} />}
      {drawer && <MobileDrawer onClose={() => setDrawer(false)} />}

      {sheet === "projects" && (
        <Sheet title="Projects" onClose={() => setSheet("")}>
          <ul className="divide-y divide-white/10">
            {["", ...projects].map((p) => (
              <li key={p || "all"}>
                <button
                  type="button"
                  onClick={() => {
                    setProject(p);
                    setSheet("");
                  }}
                  className="flex w-full items-center justify-between py-3 text-start font-semibold"
                >
                  {p || "All Projects"}
                  {project === p && <Check className="h-5 w-5 text-[#ff8a3d]" />}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {sheet === "profile" && (
        <Sheet title="Profile" onClose={() => setSheet("")}>
          {user && (
            <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="font-bold">{user.name}</p>
              <p className="text-sm text-white/60">{user.email}</p>
              {user.project && <p className="mt-1 text-sm text-white/60">{user.project}</p>}
            </div>
          )}
          {install.canShow && (
            <button type="button" onClick={install.run} className="mb-2 flex w-full items-center gap-3 rounded-xl bg-white/5 px-4 py-3 font-semibold text-[#ff8a3d]">
              <Download className="h-5 w-5" /> Install app
            </button>
          )}
          <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl bg-white/5 px-4 py-3 font-semibold text-red-400">
            <LogOut className="h-5 w-5" /> Sign out
          </button>
        </Sheet>
      )}
    </>
  );
}
