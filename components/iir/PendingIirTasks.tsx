"use client";

/**
 * "Reports you must file": the FICCs whose Incident Investigation Report this
 * person (the project manager chosen on the FICC) has to upload within 48 hours.
 * An IIR can only be started from here — it opens already filled from the FICC.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock, FileWarning } from "lucide-react";
import { useIncidents } from "@/context/IncidentsContext";
import { useMyIirTasks } from "@/lib/useMyIirTasks";

function left(dueAt: string | null, now: number) {
  if (!dueAt) return { text: "48 h", late: false };
  const ms = new Date(dueAt).getTime() - now;
  if (ms <= 0) return { text: "Overdue", late: true };
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return { text: `${h}h ${String(m).padStart(2, "0")}m left`, late: false };
}

export default function PendingIirTasks({ startBase, onStart }: { startBase: string; onStart?: (incidentId: string) => void }) {
  const { incidents } = useIncidents();
  const tasks = useMyIirTasks(incidents);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (tasks.length === 0) return null;
  return (
    <div className="mb-5 rounded-2xl border border-[#f36f24]/50 bg-[#f36f24]/10 p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#ff8a3d]">
        <FileWarning className="h-4 w-4" /> Incident reports you must file ({tasks.length})
      </p>
      <ul className="space-y-2">
        {tasks.map((t) => {
          const d = left(t.dueAt, now);
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white">
              <span className="font-bold">FICC #{t.incidentNumber}</span>
              <span className="text-white/75">{[t.projectName, t.category].filter(Boolean).join(" · ")}</span>
              <span className={`inline-flex items-center gap-1 text-xs font-bold ${d.late ? "text-red-400" : "text-amber-300"}`}>
                <Clock className="h-3.5 w-3.5" /> {d.text}
              </span>
              {onStart ? (
                <button type="button" onClick={() => onStart(t.id)} className="ml-auto rounded-lg bg-[#f36f24] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#ff7d33]">
                  Start report
                </button>
              ) : (
                <Link href={`${startBase}?ficc=${t.id}`} className="ml-auto rounded-lg bg-[#f36f24] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#ff7d33]">
                  Start report
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
