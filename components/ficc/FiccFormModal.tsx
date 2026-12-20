"use client";

/**
 * "Add FICC" form modal — collects the fields the user asked for (Incident
 * Type, Project, Location, Date, Time, Description, Project Director,
 * Project Manager, Construction Manager, Site Person In Charge,
 * Investigation commenced, site photos) and creates the incidents row via
 * IncidentsContext.submitFicc(), which also starts the 48h IIR window and
 * fires the deadline-notice email. Same portal-modal shell as
 * components/pmv/PmvLogFormModal.tsx (see that file's comment for why a
 * portal is required here).
 */

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ImagePlus, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { compressImage } from "@/lib/compressImage";
import { supabase } from "@/lib/supabaseClient";
import { PROJECTS } from "@/lib/mockData";
import EmployeeTextAutocomplete from "@/components/EmployeeTextAutocomplete";
import type { FiccInput } from "@/types/incident";

const INCIDENT_TYPE_OPTIONS = [
  "LSR Violation",
  "Near Miss",
  "Significant Near Miss",
  "First Aid Case",
  "Medical Treatment Case",
  "Restricted Work Case",
  "Recordable Injury",
  "Property Damage",
  "Dangerous Occurrence",
  "Road Traffic Accident",
  "Fire",
  "Environmental",
  "Non-Occupational Illness",
  "Altercation",
  "Other",
];

interface FiccFormModalProps {
  onClose: () => void;
  onSubmit: (values: FiccInput) => Promise<void>;
  /** Show the form in the page itself (phone app → FICC Report) instead of a pop-up. */
  embedded?: boolean;
}

export default function FiccFormModal({ onClose, onSubmit, embedded = false }: FiccFormModalProps) {
  const { t, locale } = useLanguage();
  const ar = locale === "ar";
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [values, setValues] = useState<FiccInput>({
    incidentCategory: "",
    projectName: "",
    incidentLocation: "",
    incidentDate: "",
    incidentTime: "",
    incidentDescription: "",
    projectDirector: "",
    projectManager: "",
    constructionManager: "",
    spic: "",
    investigationCommenced: false,
    photos: [],
    iirAssignedIds: [],
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const update = <K extends keyof FiccInput>(key: K, value: FiccInput[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  // App users who can be asked for the IIR (it shows in their bell).
  const [people, setPeople] = useState<{ id: string; name: string; project: string }[]>([]);
  useEffect(() => {
    let active = true;
    supabase
      .from("profiles")
      .select("id, full_name, email, project")
      .eq("is_approved", true)
      .order("full_name")
      .then(({ data }) => {
        if (active) setPeople((data ?? []).map((p) => ({ id: p.id, name: p.full_name || p.email || "—", project: p.project ?? "" })));
      });
    return () => {
      active = false;
    };
  }, []);

  const [readingPhotos, setReadingPhotos] = useState(false);
  const addPhotos = async (files: File[]) => {
    if (files.length === 0) return;
    setError("");
    setReadingPhotos(true);
    try {
      const added = await Promise.all(files.map((f) => compressImage(f)));
      setValues((prev) => ({ ...prev, photos: [...prev.photos, ...added] }));
    } catch {
      setError(ar ? "تعذرت قراءة الصورة، جرّب صورة JPG أو PNG." : "That photo can't be read. Try a JPG or PNG.");
    } finally {
      setReadingPhotos(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (values.iirAssignedIds.length === 0) {
      setError(ar ? "اختر المسؤول (واحد أو أكثر) عن تقرير IIR." : "Choose who must file the IIR (one or more).");
      return;
    }
    setIsSaving(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.genericError);
    } finally {
      setIsSaving(false);
    }
  };

  if (!mounted) return null;

  const card = (
      <div
        className={`card !bg-brand-surface w-full ${embedded ? "" : "max-h-[90vh] max-w-2xl overflow-y-auto"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {!embedded && (
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-brand-black">{t.ficc.addFiccTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="shrink-0 text-brand-gray transition hover:text-brand-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label-field">{t.ficc.incidentType}</label>
              <select
                required
                value={values.incidentCategory}
                onChange={(e) => update("incidentCategory", e.target.value)}
                className="input-field"
              >
                <option value="">{t.common.select}</option>
                {INCIDENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">{t.ficc.project}</label>
              <select
                required
                value={values.projectName}
                onChange={(e) => update("projectName", e.target.value)}
                className="input-field"
              >
                <option value="">{t.common.select}</option>
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">{t.ficc.location}</label>
              <input
                required
                type="text"
                value={values.incidentLocation}
                onChange={(e) => update("incidentLocation", e.target.value)}
                className="input-field"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-field">{t.ficc.date}</label>
                <input
                  required
                  type="date"
                  value={values.incidentDate}
                  onChange={(e) => update("incidentDate", e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">{t.ficc.time}</label>
                <input
                  required
                  type="time"
                  value={values.incidentTime}
                  onChange={(e) => update("incidentTime", e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="label-field">{t.ficc.description}</label>
            <textarea
              required
              rows={4}
              value={values.incidentDescription}
              onChange={(e) => update("incidentDescription", e.target.value)}
              className="input-field"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label-field">{t.ficc.projectDirector}</label>
              <EmployeeTextAutocomplete
                value={values.projectDirector}
                onChange={(v) => update("projectDirector", v)}
              />
            </div>
            <div>
              <label className="label-field">{t.ficc.projectManager}</label>
              <EmployeeTextAutocomplete
                value={values.projectManager}
                onChange={(v) => update("projectManager", v)}
              />
            </div>
            <div>
              <label className="label-field">{t.ficc.constructionManager}</label>
              <EmployeeTextAutocomplete
                value={values.constructionManager}
                onChange={(v) => update("constructionManager", v)}
              />
            </div>
            <div>
              <label className="label-field">{t.ficc.spic}</label>
              <EmployeeTextAutocomplete
                value={values.spic}
                onChange={(v) => update("spic", v)}
              />
            </div>
          </div>

          <div>
            <label className="label-field" htmlFor="ficc-iir-person">
              {ar ? "المسؤول عن رفع تقرير الحادث (IIR)" : "Person to upload the Incident Report (IIR)"}
            </label>
            <select
              id="ficc-iir-person"
              value=""
              onChange={(e) => e.target.value && update("iirAssignedIds", [...values.iirAssignedIds, e.target.value])}
              className="input-field"
            >
              <option value="">{values.iirAssignedIds.length ? (ar ? "إضافة شخص آخر…" : "Add another person…") : t.common.select}</option>
              {people
                .filter((p) => !values.iirAssignedIds.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project ? `${p.name} · ${p.project}` : p.name}
                  </option>
                ))}
            </select>
            {values.iirAssignedIds.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {values.iirAssignedIds.map((id) => (
                  <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-black/5 px-3 py-1 text-xs font-semibold text-brand-black">
                    {people.find((p) => p.id === id)?.name ?? "…"}
                    <button type="button" aria-label="Remove" onClick={() => update("iirAssignedIds", values.iirAssignedIds.filter((x) => x !== id))} className="text-brand-gray hover:text-red-500">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-brand-gray">
              {ar ? "سيظهر له تنبيه في الجرس لرفع التقرير خلال يومين (48 ساعة)." : "Each of them gets a bell notification to upload the report within 2 days (48 hours — any one can file it)."}
            </p>
          </div>

          <div>
            <p className="label-field">{ar ? "الصور" : "Photos"}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {values.photos.map((src, i) => (
                <div key={i} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-brand-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setValues((prev) => ({ ...prev, photos: prev.photos.filter((_, k) => k !== i) }))}
                    aria-label={ar ? "إزالة الصورة" : "Remove photo"}
                    className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded-full text-white"
                    style={{ background: "rgba(0,0,0,0.65)" }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-brand-border text-center text-xs font-semibold text-brand-orange transition hover:border-brand-orange">
                <ImagePlus className="h-6 w-6" />
                {readingPhotos ? "…" : ar ? "إضافة صورة" : "Add photo"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  disabled={readingPhotos}
                  onChange={(e) => {
                    addPhotos(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-brand-grayDark">
            <input
              type="checkbox"
              checked={values.investigationCommenced}
              onChange={(e) => update("investigationCommenced", e.target.checked)}
              className="h-4 w-4 rounded border-brand-border"
            />
            {t.ficc.investigationCommenced}
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-brand-border pt-5">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={isSaving || readingPhotos} className="btn-primary">
              {isSaving ? t.ficc.submitting : t.ficc.submitFicc}
            </button>
          </div>
        </form>
      </div>
  );

  if (embedded) return card;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      {card}
    </div>,
    document.body
  );
}
