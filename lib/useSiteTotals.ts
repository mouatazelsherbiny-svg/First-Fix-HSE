"use client";

/**
 * One project's running totals for the construction-site view of the live
 * screen (components/live/SiteScene): observations, good practices,
 * incidents and safe man-hours from live_project_totals() (see
 * supabase/migrations/20261209_live_project_totals.sql), and the HSE staff on
 * the employee roster. Re-read every minute.
 */

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { projectName } from "@/lib/projectNames";

export interface SiteTotals {
  observations: number;
  goodPractices: number;
  incidents: number;
  safeHours: number;
  safetyManpower: number;
}

const REFRESH_MS = 60_000;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function useSiteTotals(project: string): SiteTotals | null {
  const [totals, setTotals] = useState<SiteTotals | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [t, staff] = await Promise.all([
        supabase.rpc("live_project_totals"),
        supabase.from("employees").select("project").or("department.ilike.*hse*,department.ilike.*hsse*,department.ilike.*safety*").limit(5000),
      ]);
      if (!alive) return;
      const rows = (t.data ?? []) as { project_name: string; observations: number; good_practices: number; incidents: number; safe_hours: number | string }[];
      const sum = { observations: 0, goodPractices: 0, incidents: 0, safeHours: 0, safetyManpower: 0 };
      for (const r of rows) {
        if (!same(projectName(r.project_name), project)) continue;
        sum.observations += Number(r.observations) || 0;
        sum.goodPractices += Number(r.good_practices) || 0;
        sum.incidents += Number(r.incidents) || 0;
        sum.safeHours += Number(r.safe_hours) || 0;
      }
      for (const e of (staff.data ?? []) as { project: string | null }[]) if (same(projectName(e.project), project)) sum.safetyManpower++;
      setTotals(sum);
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [project]);

  return totals;
}
