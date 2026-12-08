"use client";

import { useEffect, useState } from "react";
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
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    supabase.rpc("hse_training_by_month").then(({ data }) => {
      if (active && Array.isArray(data)) setRows(data as TrainingMonth[]);
    });
    return () => {
      active = false;
    };
  }, [enabled]);
  return rows;
}
