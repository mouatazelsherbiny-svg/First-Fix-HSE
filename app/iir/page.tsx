"use client";

/** IIR — Incident Investigation Reports (main app): every report, open / Word / PDF, and New IIR. */

import { useMonthScoped } from "@/components/table/PageMonth";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FileDown, FileText, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import BackToReports, { useFromReports } from "@/components/reports/BackToReports";
import ReportTabs from "@/components/reports/ReportTabs";
import PendingIirTasks from "@/components/iir/PendingIirTasks";
import { useAuth } from "@/context/AuthContext";
import { DarkPanel, SEARCH_INPUT, TABLE_TITLE, TD, TH, TH_ROW, TR } from "@/components/charts/InjuryStyle";
import { useProjectScoped } from "@/context/ProjectFilterContext";
import { supabase } from "@/lib/supabaseClient";
import { fmtDate, IIR_LIST_COLUMNS, mapIir, tlpTone, type IirReport } from "@/lib/iir";
import { exportIirWord } from "@/lib/iirWord";
import IirEditor from "@/components/iir/IirEditor";

export default function IirListPage() {
  return (
    <ProtectedRoute>
      <IirList />
    </ProtectedRoute>
  );
}

const TONE: Record<string, string> = { high: "bg-red-600 text-white", medium: "bg-yellow-400 text-black", low: "bg-green-500 text-black" };

function IirList() {
  const { user } = useAuth();
  const canManage = !!user?.canViewIir;
  const isAdmin = user?.role === "admin";
  const fromReports = useFromReports();
  const [rows, setRows] = useState<IirReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  // The report pop-up: a new one (adding), one started from a FICC (incidentId), or an existing one (openId).
  const [adding, setAdding] = useState(false);
  const [incidentId, setIncidentId] = useState<string | undefined>();
  const [openId, setOpenId] = useState<string | undefined>();
  useEffect(() => {
    const start = new URLSearchParams(window.location.search).get("start");
    if (start) {
      setIncidentId(start);
      setAdding(true);
    }
  }, []);
  const closeModal = () => {
    setAdding(false);
    setIncidentId(undefined);
    setOpenId(undefined);
  };

  const load = () =>
    supabase
      .from("iir_reports")
      .select(IIR_LIST_COLUMNS)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRows((data ?? []).map(mapIir));
        setLoading(false);
      });
  useEffect(() => {
    load();
  }, []);

  const scoped = useMonthScoped(
    useProjectScoped(rows, (r) => r.data.project),
    (r) => r.data.incidentDate || r.createdAt
  );
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? scoped.filter((r) => [r.data.project, r.data.coverCategory, r.createdByName, r.data.location, r.data.firstName, r.data.surname].join(" ").toLowerCase().includes(q))
      : scoped;
  }, [scoped, query]);

  const word = async (id: string) => {
    setBusy(id);
    try {
      const { data } = await supabase.from("iir_reports").select("*").eq("id", id).single();
      if (data) await exportIirWord(mapIir(data));
    } finally {
      setBusy("");
    }
  };
  const remove = async (r: IirReport) => {
    if (!r.id || !window.confirm(`Delete the IIR for ${r.data.project || "this project"}?`)) return;
    await supabase.from("iir_reports").delete().eq("id", r.id);
    setRows((x) => x.filter((y) => y.id !== r.id));
  };

  return (
    <div>
      {adding && <NewIirModal incidentId={incidentId} id={openId} onClose={closeModal} onSaved={load} />}
      <BackToReports />
      <PageTitle section="IIR" title="Incident Investigation Report">
        {canManage && (
          <button type="button" onClick={() => setAdding(true)} className="btn-primary gap-2">
            <Plus className="h-4 w-4" /> New IIR
          </button>
        )}
      </PageTitle>
      <PendingIirTasks
        startBase="/iir/new"
        onStart={(inc) => {
          setIncidentId(inc);
          setAdding(true);
        }}
      />
      {fromReports && <ReportTabs active="incident" />}
      <DarkPanel>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className={TABLE_TITLE}>Reports</h2>
          <label className="relative w-full sm:ms-auto sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search project, category, employee…" className={SEARCH_INPUT} />
          </label>
        </div>
        <div className="overflow-x-auto rounded-lg">
          <table className="w-full min-w-[900px] text-start text-sm">
            <thead>
              <tr className={TH_ROW}>
                <th className={`${TH} rounded-s-lg`}>Project</th>
                <th className={TH}>Incident Category</th>
                <th className={TH}>Incident Date</th>
                <th className={TH}>Location</th>
                <th className={`${TH} !text-center`}>Total Loss Potential</th>
                <th className={TH}>Filed by</th>
                <th className={`${TH} rounded-e-lg !text-center`}>Export</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-white/50">
                    Loading…
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-white/50">
                    No IIR yet.
                  </td>
                </tr>
              ) : (
                list.map((r) => {
                  const tone = tlpTone(r.data.tlp);
                  return (
                    <tr key={r.id} onClick={() => {
                        setOpenId(r.id);
                        setAdding(true);
                      }} className={`${TR} cursor-pointer`}>
                      <td className={`${TD} font-bold text-white`}>{r.data.project || "—"}</td>
                      <td className={`${TD} text-white/85`}>{r.data.coverCategory || "—"}</td>
                      <td className={`${TD} whitespace-nowrap text-white/80`}>{fmtDate(r.data.incidentDate) || "—"}</td>
                      <td className={`${TD} text-white/80`}>{r.data.location || "—"}</td>
                      <td className={`${TD} text-center`}>
                        {tone ? <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${TONE[tone]}`}>{r.data.tlp}</span> : <span className="text-white/40">—</span>}
                      </td>
                      <td className={`${TD} text-white/80`}>
                        {r.createdByName || "—"}
                        <div className="text-[11px] text-white/45">{fmtDate((r.createdAt ?? "").slice(0, 10))}</div>
                      </td>
                      <td className={`${TD} text-center`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => r.id && word(r.id)}
                            title="Download Word"
                            className="flex h-9 items-center gap-1 rounded-md border border-[#2b579a]/70 bg-[#2b579a]/25 px-2 text-xs font-bold text-white hover:bg-[#2b579a]/50"
                          >
                            {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Word
                          </button>
                          <a
                            href={`/iir/${r.id}/print`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Print / save as PDF"
                            className="flex h-9 items-center gap-1 rounded-md border border-red-500/60 bg-red-500/15 px-2 text-xs font-bold text-white hover:bg-red-500/30"
                          >
                            <FileText className="h-4 w-4" /> PDF
                          </a>
                          {isAdmin && <button type="button" onClick={() => remove(r)} title="Delete" className="flex h-9 w-9 items-center justify-center rounded-md text-white/50 hover:bg-red-500/20 hover:text-red-400">
                            <Trash2 className="h-4 w-4" />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </DarkPanel>
    </div>
  );
}

/** New IIR pop-up — same look as "Add Record — Observation": field-by-field form in a modal. */
function NewIirModal({ onClose, onSaved, incidentId, id }: { onClose: () => void; onSaved: () => void; incidentId?: string; id?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="card !bg-brand-surface max-h-[90vh] w-full max-w-3xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-brand-black">{id ? "Incident Investigation Report" : "Add Record — New IIR"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 text-brand-gray transition hover:text-brand-black">
            <X className="h-5 w-5" />
          </button>
        </div>
        <IirEditor
          key={id ?? incidentId ?? "new"}
          id={id}
          incidentId={incidentId}
          variant="modal"
          onSaved={() => {
            onSaved();
            setTimeout(onClose, 900);
          }}
        />
      </div>
    </div>,
    document.body
  );
}
