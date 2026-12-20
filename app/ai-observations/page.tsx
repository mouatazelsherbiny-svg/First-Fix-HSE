"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, ShieldAlert, Sparkles, Trash2, X } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabaseClient";
import { compressImage } from "@/lib/compressImage";
import { CLASSIFICATIONS, OBSERVATION_TYPES, RISK_RATINGS } from "@/lib/mockData";
import { projectName } from "@/lib/projectNames";
import { JOB_CODE_PROJECTS } from "@/lib/projectNames";
import { TABLE_TITLE, TH_ROW } from "@/components/charts/InjuryStyle";

const ORANGE = "#f36f24";
const CARD_BG = "linear-gradient(160deg, #1a1a1d 0%, #121214 100%)";
const CARD = "rounded-2xl border border-white/[0.08] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]";
const FIELD = "w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-[#f36f24]";

interface Draft {
  key: string;
  photo: string;
  type: string;
  classification: string;
  risk: string;
  details: string;
  recommendation: string;
}
interface Row {
  id: string;
  created_at: string;
  project_name: string;
  observation_type: string;
  classification: string;
  risk_rating: string;
  details: string;
  recommendation: string;
  photo: string | null;
  status: string;
}

const RISK_COLOR: Record<string, string> = {
  High: "bg-red-500/20 text-red-300 border-red-400/40",
  Medium: "bg-amber-500/20 text-amber-300 border-amber-400/40",
  Low: "bg-sky-500/20 text-sky-300 border-sky-400/40",
  "Good Practice": "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
};
const Pill = ({ v }: { v: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${RISK_COLOR[v] ?? "border-white/20 text-white/70"}`}>{v}</span>
);

export default function AiObservationsPage() {
  return (
    <ProtectedRoute>
      <Inner />
    </ProtectedRoute>
  );
}

function Inner() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    const prev = main.style.background;
    main.style.background = "#0a0a0c";
    return () => {
      main.style.background = prev;
    };
  }, []);

  const projects = useMemo(() => Array.from(new Set(Object.values(JOB_CODE_PROJECTS).map((p) => projectName(p)))).sort(), []);
  const [project, setProject] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [del, setDel] = useState<Row | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("ai_observations")
      .select("id,created_at,project_name,observation_type,classification,risk_rating,details,recommendation,photo,status")
      .order("created_at", { ascending: false })
      .limit(300);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center text-white/70">
        <ShieldAlert className="h-10 w-10 text-[#ff8a3d]" />
        <p className="text-sm">This page is private.</p>
      </div>
    );
  }

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const out: string[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) continue;
      try {
        out.push(await compressImage(f, 1600, 0.8));
      } catch {
        /* skip unreadable */
      }
    }
    setPhotos((p) => [...p, ...out]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const analyze = async () => {
    setError("");
    setBusy(true);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token ?? "";
      const found: Draft[] = [];
      for (let i = 0; i < photos.length; i++) {
        setProgress(`Analyzing photo ${i + 1} of ${photos.length}...`);
        const res = await fetch("/api/analyze-observations", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ image: photos[i] }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
        for (const o of j.observations as Omit<Draft, "key" | "photo">[]) {
          found.push({ key: `${Date.now()}-${i}-${found.length}`, photo: photos[i], ...o });
        }
      }
      setDrafts((d) => [...d, ...found]);
      setPhotos([]);
      if (found.length === 0) setError("No observations found in these photos.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  const setDraft = (key: string, patch: Partial<Draft>) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const saveAll = async () => {
    if (!project) return setError("Choose the project first.");
    setSaving(true);
    setError("");
    const { error: err } = await supabase.from("ai_observations").insert(
      drafts.map((d) => ({
        project_name: project,
        observation_type: d.type,
        classification: d.classification,
        risk_rating: d.risk,
        details: d.details,
        recommendation: d.recommendation,
        photo: d.photo,
        status: d.classification === "Good Practice" ? "Good Practice" : "Open",
      })),
    );
    setSaving(false);
    if (err) return setError(err.message);
    setDrafts([]);
    void load();
  };

  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const kpis = [
    { label: "Total", value: rows.length },
    { label: "High", value: count((r) => r.risk_rating === "High") },
    { label: "Medium", value: count((r) => r.risk_rating === "Medium") },
    { label: "Low", value: count((r) => r.risk_rating === "Low") },
    { label: "Good Practice", value: count((r) => r.classification === "Good Practice") },
  ];

  return (
    <div className="space-y-6 text-white">
      <div className="flex items-center gap-3">
        <Sparkles className="h-7 w-7" style={{ color: ORANGE }} />
        <h1 className="text-2xl font-bold">AI Observations</h1>
      </div>

      {/* Upload */}
      <div className={`${CARD} p-5`} style={{ background: CARD_BG }}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <h2 className={TABLE_TITLE}>Upload photos</h2>
          <select value={project} onChange={(e) => setProject(e.target.value)} className={`${FIELD} sm:ms-auto sm:max-w-xs`}>
            <option value="">Project...</option>
            {projects.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <div className="flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <div key={i} className="relative h-24 w-24 overflow-hidden rounded-xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute end-1 top-1 rounded-full bg-black/70 p-0.5">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-white/25 text-xs text-white/70 hover:border-[#f36f24] hover:text-white"
          >
            <ImagePlus className="h-6 w-6" /> Add photo
          </button>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            disabled={busy || photos.length === 0}
            onClick={analyze}
            className="inline-flex items-center gap-2 rounded-xl bg-[#f36f24] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Analyze with AI
          </button>
          {progress && <span className="text-sm text-white/70">{progress}</span>}
        </div>
        {error && <p className="mt-3 rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      </div>

      {/* Review what the AI found, then add to the report */}
      {drafts.length > 0 && (
        <div className={`${CARD} p-5`} style={{ background: CARD_BG }}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className={TABLE_TITLE}>Found by AI ({drafts.length}) — review, edit, then add</h2>
            <button
              type="button"
              disabled={saving}
              onClick={saveAll}
              className="ms-auto inline-flex items-center gap-2 rounded-xl bg-[#f36f24] px-5 py-2.5 text-sm font-bold disabled:opacity-40"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Add all to report
            </button>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {drafts.map((d) => (
              <div key={d.key} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.photo} alt="" onClick={() => setZoom(d.photo)} className="h-28 w-28 shrink-0 cursor-zoom-in rounded-lg object-cover" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <select value={d.type} onChange={(e) => setDraft(d.key, { type: e.target.value })} className={FIELD}>
                      {OBSERVATION_TYPES.map((o) => <option key={o}>{o}</option>)}
                    </select>
                    <select value={d.classification} onChange={(e) => setDraft(d.key, { classification: e.target.value })} className={FIELD}>
                      {CLASSIFICATIONS.map((o) => <option key={o}>{o}</option>)}
                    </select>
                    <select value={d.risk} onChange={(e) => setDraft(d.key, { risk: e.target.value })} className={FIELD}>
                      {RISK_RATINGS.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                  <textarea value={d.details} onChange={(e) => setDraft(d.key, { details: e.target.value })} rows={3} className={FIELD} />
                  <input value={d.recommendation} onChange={(e) => setDraft(d.key, { recommendation: e.target.value })} placeholder="Recommendation" className={FIELD} />
                </div>
                <button type="button" onClick={() => setDrafts((x) => x.filter((y) => y.key !== d.key))} className="self-start text-white/50 hover:text-red-400" title="Remove">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.label} className={`${CARD} px-5 py-4`} style={{ background: CARD_BG }}>
            <p className="text-[30px] font-bold leading-none tabular-nums">{k.value}</p>
            <p className="mt-1.5 text-sm font-medium text-white/70">{k.label}</p>
          </div>
        ))}
      </div>

      <div className={`${CARD} p-4 sm:p-5`} style={{ background: CARD_BG }}>
        <h2 className={`${TABLE_TITLE} mb-3`}>AI Observation Report</h2>
        <div className="max-h-[640px] overflow-auto rounded-lg">
          <table className="w-full min-w-[980px] text-start text-sm">
            <thead className="sticky top-0 z-10">
              <tr className={TH_ROW}>
                <th className="rounded-s-lg px-3 py-2.5 text-start">#</th>
                <th className="px-3 py-2.5 text-start">Photo</th>
                <th className="px-3 py-2.5 text-start">Project</th>
                <th className="px-3 py-2.5 text-start">Type</th>
                <th className="px-3 py-2.5 text-start">Classification</th>
                <th className="px-3 py-2.5 text-center">Risk</th>
                <th className="px-3 py-2.5 text-start">Details / Recommendation</th>
                <th className="px-3 py-2.5 text-start">Date</th>
                <th className="rounded-e-lg px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-10 text-center text-white/55">No observations yet. Upload a photo above.</td></tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id} className="border-b border-white/[0.07] align-top last:border-0">
                  <td className="px-3 py-2.5 font-bold">{rows.length - i}</td>
                  <td className="px-3 py-2">
                    {r.photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.photo} alt="" onClick={() => setZoom(r.photo)} className="h-14 w-14 cursor-zoom-in rounded-lg object-cover" />
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-white/80">{r.project_name}</td>
                  <td className="px-3 py-2.5 text-white/80">{r.observation_type}</td>
                  <td className="px-3 py-2.5 text-white/80">{r.classification}</td>
                  <td className="px-3 py-2.5 text-center"><Pill v={r.risk_rating} /></td>
                  <td className="max-w-md px-3 py-2.5 text-white/85">
                    {r.details}
                    {r.recommendation && <p className="mt-1 text-xs text-[#ffa31a]">Action: {r.recommendation}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-white/80">{new Date(r.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</td>
                  <td className="px-3 py-2.5">
                    <button type="button" onClick={() => setDel(r)} className="text-red-400 hover:text-red-300" title="Delete"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
      {del && (
        <ConfirmDialog
          title="Delete this observation?"
          message="It will be removed from the report."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          isBusy={false}
          error=""
          onConfirm={async () => {
            await supabase.from("ai_observations").delete().eq("id", del.id);
            setDel(null);
            void load();
          }}
          onClose={() => setDel(null)}
        />
      )}
    </div>
  );
}
