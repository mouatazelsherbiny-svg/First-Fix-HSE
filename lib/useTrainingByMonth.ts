"use client";

import { useEffect, useState } from "react";
import { useProjectFilter } from "@/context/ProjectFilterContext";
import { supabase } from "@/lib/supabaseClient";

export interface TrainingMonth {
  month: string;
  total: number;
  employees: number;
  hours: number;
  valid: number;
  expired: number;
}

/** Company-wide training totals per month (the table is too big to load whole). */
export function useTrainingByMonth(enabled = true): TrainingMonth[] {
  const [rows, setRows] = useState<TrainingMonth[]>([]);
  // These are every project's hours together: not shown to someone held to one project.
  const { locked } = useProjectFilter();
  useEffect(() => {
    if (!enabled || locked) return setRows([]);
    let active = true;
    supabase.rpc("hse_training_by_month").then(({ data }) => {
      if (active && Array.isArray(data)) setRows(data as TrainingMonth[]);
    });
    return () => {
      active = false;
    };
  }, [enabled, locked]);
  return rows;
}
