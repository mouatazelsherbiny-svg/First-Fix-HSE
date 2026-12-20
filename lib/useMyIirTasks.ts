"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabaseClient";

/** A FICC whose IIR this user was asked to upload and isn't closed yet. */
export interface IirTask {
  id: string;
  incidentNumber: number;
  projectName: string;
  category: string;
  dueAt: string | null;
}

/** Looks on its own (not through the project-filtered incidents) so the bell is
 *  the same on every page; again every 2 minutes, when the tab comes back, and
 *  whenever `changed` does (e.g. an IIR was just uploaded). */
export function useMyIirTasks(changed?: unknown): IirTask[] {
  const userId = useAuth().user?.id;
  const [tasks, setTasks] = useState<IirTask[]>([]);

  useEffect(() => {
    if (!userId) {
      setTasks([]);
      return;
    }
    let active = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const { data, error } = await supabase
        .from("incidents")
        .select("id,incident_number,project_name,incident_category,iir_due_at")
        .or(`iir_assigned_to.eq.${userId},iir_assigned_ids.cs.{${userId}}`)
        .or("iir_status.is.null,iir_status.neq.Closed")
        .order("iir_due_at");
      if (!active || error) return;
      setTasks(
        (data ?? []).map((r) => ({ id: r.id, incidentNumber: r.incident_number, projectName: r.project_name, category: r.incident_category, dueAt: r.iir_due_at }))
      );
    };
    load();
    const timer = setInterval(load, 120_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [userId, changed]);

  return tasks;
}
