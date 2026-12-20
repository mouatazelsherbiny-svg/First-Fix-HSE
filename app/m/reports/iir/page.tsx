"use client";

/**
 * Phone app → IIR: the reports this person must file (from FICCs, 48 hours),
 * and the report itself — started only from a pending FICC, already filled
 * from it. After submitting, the same report stays open (Save updates it).
 */

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import IirEditor from "@/components/iir/IirEditor";
import PendingIirTasks from "@/components/iir/PendingIirTasks";
import { useAuth } from "@/context/AuthContext";

export default function MobileIirPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={null}>
        <MobileIir />
      </Suspense>
    </ProtectedRoute>
  );
}

function MobileIir() {
  const ficc = useSearchParams().get("ficc") ?? undefined;
  const canManage = !!useAuth().user?.canViewIir;
  const [n, setN] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
    <div>
      <PageTitle section="IIR" title="Incident Investigation Report">
        {saved && canManage && !ficc && (
          <button
            type="button"
            onClick={() => {
              setN((x) => x + 1);
              setSaved(false);
              window.scrollTo({ top: 0 });
            }}
            className="btn-secondary gap-2"
          >
            <Plus className="h-4 w-4" /> New IIR
          </button>
        )}
      </PageTitle>
      {!ficc && <PendingIirTasks startBase="/m/reports/iir" />}
      {(ficc || canManage) && <IirEditor key={`${ficc ?? "new"}-${n}`} variant="mobile" incidentId={ficc} onSaved={() => setSaved(true)} />}
      {!ficc && !canManage && <p className="py-8 text-center text-sm text-white/60">No report is waiting for you. When a FICC is raised for your project, it appears here.</p>}
    </div>
  );
}
