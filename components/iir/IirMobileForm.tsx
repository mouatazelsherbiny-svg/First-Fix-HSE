"use client";

/**
 * IIR in the phone app, filled field by field like the Daily Observation form
 * (dark cards, a label over each box, drop-downs and tick boxes) instead of
 * the Word-style sheet. It edits the same IirReport as IirSheet, so Save,
 * Word and PDF are unchanged.
 */

import { createContext, useContext, useRef, useState } from "react";
import { Camera, ChevronDown, Paperclip, Plus, Trash2 } from "lucide-react";
import SignaturePad from "@/components/SignaturePad";
import { compressImage } from "@/lib/compressImage";
import { PROJECTS } from "@/lib/mockData";
import {
  ACTION_CAUSE,
  emptyPhoto,
  ENV_SEVERITY,
  IMPACT_ENERGY,
  IMPACT_TYPE,
  INCIDENT_CATEGORIES,
  CLASSIFICATION_OPTIONS,
  LIFE_SAVING_RULES,
  OBJECT_CAUSE,
  PROCESS_CAUSE,
  RELEASED_TO,
  RISK_PROBABILITY,
  SEVERITY_LEVEL,
  tlpTone,
  TOTAL_LOSS_POTENTIAL,
  totalLossPotential,
  VALUE_CATEGORY,
  YES_NO,
  type IirAction,
  type IirData,
  type IirPhoto,
  type IirReport,
} from "@/lib/iir";

type BoolKey = {
  [K in keyof IirData]: IirData[K] extends boolean ? K : never;
}[keyof IirData];
type StrKey = {
  [K in keyof IirData]: IirData[K] extends string ? K : never;
}[keyof IirData];
type FieldType = "text" | "date" | "time" | "textarea";

/** Ticking something in a section clears that section's "Not Applicable" (same rule as the sheet). */
const NA_OF: Partial<Record<BoolKey, BoolKey>> = {
  lwc: "inj_na",
  rwc: "inj_na",
  mtc: "inj_na",
  fac: "inj_na",
  nm_fatality: "nm_na",
  nm_env: "nm_na",
  nm_property: "nm_na",
  nm_utility: "nm_na",
  own_firstFix: "pd_na",
  own_client: "pd_na",
  own_public: "pd_na",
  own_utility: "pd_na",
};

export default function IirMobileForm({
  report,
  onChange,
}: {
  report: IirReport;
  onChange: (r: IirReport) => void;
}) {
  const d = report.data;
  const set = (patch: Partial<IirReport>) => onChange({ ...report, ...patch });
  const setData = (patch: Partial<IirData>) => {
    const data = { ...d, ...patch };
    if ("severityLevel" in patch || "riskProbability" in patch) {
      const tlp = totalLossPotential(data.severityLevel, data.riskProbability);
      if (tlp) data.tlp = tlp;
    }
    set({ data });
  };
  const setAction = (i: number, patch: Partial<IirAction>) =>
    setData({
      actions: d.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)),
    });
  const setPhoto = (i: number, patch: Partial<IirPhoto>) =>
    set({
      photos: report.photos.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    });

  const tone = tlpTone(d.tlp);
  const projects = PROJECTS.filter((p) => p !== "Head Office");

  return (
    <FormCtx.Provider value={{ d, setData }}>
      <div className="space-y-4">
        <datalist id="iir-m-projects">
          {projects.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        <Section title="Report" open>
          <S
            k="coverCategory"
            label="Incident Category *"
            options={INCIDENT_CATEGORIES}
          />
          <ClassificationPick />
          <PhotoPick
            label="Cover photo"
            src={report.coverPhoto}
            onChange={(v) => set({ coverPhoto: v })}
          />
        </Section>

        <Section no="1" title="Project Details" open>
          <F k="project" label="Project *" list="iir-m-projects" />
          <F k="pmTeam" label="PM Team" />
          <F k="location" label="Location" />
          <F k="otherLocation" label="Other Location (Specify)" />
          <div className="grid grid-cols-2 gap-3">
            <F k="incidentDate" label="Incident Date" type="date" />
            <F k="incidentTime" label="Incident Time" type="time" />
            <F k="reportDate" label="Report Date" type="date" />
            <F k="reportTime" label="Report Time" type="time" />
          </div>
          <F k="spic" label="SPIC" />
          <F k="projectDirector" label="Project Director/Manager" />
          <F k="hsePm" label="HSE Project Manager" />
          <Checks
            items={[
              ["workRelated", "Work Related"],
              ["nonWorkRelated", "Non-Work Related"],
            ]}
          />
          <Checks
            items={[
              ["onSite", "On Site"],
              ["offSite", "Off Site"],
              ["rta", "Road Traffic Accident"],
            ]}
          />
          <Checks
            items={[
              ["firstFix", "First Fix"],
              ["subContractor", "Sub-Contractor"],
            ]}
          />
        </Section>

        <Section no="2" title="Incident Summary" open>
          <F
            k="summary"
            label="Task, where, what happened, what was the outcome"
            type="textarea"
          />
        </Section>

        <Section no="3" title="Employee Information">
          <div className="grid grid-cols-2 gap-3">
            <F k="firstName" label="First Name" />
            <F k="surname" label="Surname" />
          </div>
          <F k="employeeId" label="Employee ID No." />
          <F k="position" label="Position" />
          <F k="company" label="Company" />
          <div className="grid grid-cols-2 gap-3">
            <F k="dob" label="Date of Birth" type="date" />
            <F k="hireDate" label="Hire Date" type="date" />
          </div>
          <F k="tradeDate" label="Trade Date" type="date" />
        </Section>

        <Section no="4" title="Injury / Illness">
          <Checks
            na="inj_na"
            items={[
              ["lwc", "Lost Work-Day Case"],
              ["rwc", "Restricted Work-Day Case"],
              ["mtc", "Medical Treatment Case"],
              ["fac", "First Aid Case"],
            ]}
          />
          <F k="bodyPart" label="Body Part" />
          <F k="injuryDescription" label="Injury Description" type="textarea" />
          <F k="ems" label="EMS / Ambulance Transport" />
          <F k="treatment" label="Treatment" />
        </Section>

        <Section no="5" title="Near Miss">
          <Checks
            na="nm_na"
            items={[
              ["nm_fatality", "Fatality/Injury/Illness"],
              ["nm_env", "Environmental"],
              ["nm_property", "Property Damage"],
              ["nm_utility", "Utility Hit/Service Interruption"],
            ]}
          />
        </Section>

        <Section no="6" title="Environmental">
          <Checks na="env_na" items={[]} />
          <F k="envCategory" label="Environmental Category" />
          <F k="substance" label="Substance Released" />
          <F k="equipmentSource" label="Equipment / Source" />
          <S k="releasedTo" label="Released to" options={RELEASED_TO} />
          <S k="severity" label="Severity" options={ENV_SEVERITY} />
          <div className="grid grid-cols-2 gap-3">
            <F k="quantity" label="Quantity" />
            <F k="unit" label="Unit" />
          </div>
          <F
            k="spillCleanup"
            label="Spill / Release Clean-up / Disposition"
            type="textarea"
          />
          <F k="envProcessCause" label="Process / Condition Cause" />
        </Section>

        <Section no="7" title="Property Damage">
          <Checks
            na="pd_na"
            label="Owner"
            items={[
              ["own_firstFix", "First Fix"],
              ["own_client", "Client"],
              ["own_public", "Public"],
              ["own_utility", "Utility Provider"],
            ]}
          />
          <F k="equipmentType" label="Equipment Type" />
          <F k="makeModel" label="Make / Model / Type" />
          <F k="plantRegNo" label="Plant / Reg. No" />
          <F k="vandalism" label="Vandalism" />
          <S k="fire" label="Fire" options={YES_NO} />
          <S
            k="valueCategory"
            label="Value Category"
            options={VALUE_CATEGORY}
          />
        </Section>

        <Section no="8" title="Utility Hit / Service Interruption">
          <Checks na="ut_na" items={[]} />
          <F k="utilityType" label="Type" />
        </Section>

        <Section no="9" title="Incident Detail">
          <S
            k="processCause"
            label="Process / Condition Cause"
            options={PROCESS_CAUSE}
          />
          <F k="activity" label="Activity in Progress" />
          <S k="actionCause" label="Action Cause" options={ACTION_CAUSE} />
          <S k="objectCause" label="Object Cause" options={OBJECT_CAUSE} />
          <S k="impactEnergy" label="Impact Energy" options={IMPACT_ENERGY} />
          <Checks
            items={[
              ["behaviour", "Behaviour"],
              ["condition", "Condition"],
              ["environment", "Environment"],
            ]}
          />
        </Section>

        <Section no="10" title="Total Loss Potential">
          <S
            k="severityLevel"
            label="Potential Severity Level"
            options={SEVERITY_LEVEL}
          />
          <S k="impactType" label="Impact Type" options={IMPACT_TYPE} />
          <S
            k="riskProbability"
            label="Risk Probability"
            options={RISK_PROBABILITY}
          />
          <div>
            <label className="label-field">
              Total Loss Potential (Severity × Probability)
            </label>
            <select
              className="input-field font-bold"
              value={d.tlp}
              onChange={(e) => setData({ tlp: e.target.value })}
              style={
                tone
                  ? {
                      background:
                        tone === "high"
                          ? "#7f1d1d"
                          : tone === "medium"
                            ? "#713f12"
                            : "#14532d",
                      color: "#fff",
                    }
                  : undefined
              }
            >
              <option value="">Select…</option>
              {TOTAL_LOSS_POTENTIAL.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </Section>

        <Section no="11" title="Causal Analysis">
          <F
            k="causalFactors"
            label="Causal / Contributory Factors"
            type="textarea"
          />
          <F
            k="causalDiscussion"
            label="Discussion of Causal Analysis"
            type="textarea"
          />
          <F k="rootCause" label="Root Cause" type="textarea" />
          <Checks
            items={[
              ["noLsr", "No Life Saving Rules Violation"],
              ["lsrViolation", "Life Saving Rule Violation"],
            ]}
          />
          {d.lsrViolation && (
            <S
              k="lsrRule"
              label="Life Saving Rule"
              options={LIFE_SAVING_RULES}
            />
          )}
        </Section>

        <Section no="12" title="Corrective Actions">
          {d.actions.map((a, i) => (
            <div
              key={i}
              className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <p className="text-sm font-bold text-[#ff8a3d]">{a.hierarchy}</p>
              <div>
                <label className="label-field">Action</label>
                <textarea
                  className="input-field resize-none"
                  rows={2}
                  value={a.action}
                  onChange={(e) => setAction(i, { action: e.target.value })}
                />
              </div>
              <div>
                <label className="label-field">Responsible person</label>
                <input
                  className="input-field"
                  value={a.responsible}
                  onChange={(e) =>
                    setAction(i, { responsible: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-field">Due Date</label>
                  <input
                    className="input-field"
                    type="date"
                    value={a.due}
                    onChange={(e) => setAction(i, { due: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field">Completed Date</label>
                  <input
                    className="input-field"
                    type="date"
                    value={a.completed}
                    onChange={(e) =>
                      setAction(i, { completed: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </Section>

        <Section no="13" title="Report Sign Off">
          {(
            [
              [
                "Completed By – HSE Manager / Lead",
                "hseName",
                "hse",
                "hseDate",
              ],
              [
                "Responsible Project Manager / Director",
                "pmName",
                "pm",
                "pmDate",
              ],
            ] as const
          ).map(([title, nameK, sigK, dateK]) => (
            <div
              key={sigK}
              className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <p className="text-sm font-bold text-white">{title}</p>
              <F k={nameK} label="Name" />
              <div>
                <label className="label-field">Signature</label>
                <SignaturePad
                  label=""
                  value={report.signatures[sigK]}
                  onChange={(v) =>
                    set({ signatures: { ...report.signatures, [sigK]: v } })
                  }
                />
              </div>
              <F k={dateK} label="Date" type="date" />
            </div>
          ))}
        </Section>

        <Section no="14" title="Attachments">
          <Checks
            items={[
              ["att_starrt", "STARRT Card/s"],
              ["att_witness", "Witness Statement/s"],
              ["att_permit", "Permit/s"],
              ["att_equipment", "Equipment Specs"],
              ["att_training", "Training / TBT"],
            ]}
          />
          <F k="attOther" label="Other" />
        </Section>

        <Section no="15" title="Photos">
          {report.photos.map((p, i) => (
            <div
              key={i}
              className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-white">Photo {i + 1}</p>
                {report.photos.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      set({ photos: report.photos.filter((_, j) => j !== i) })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                )}
              </div>
              <PhotoPick
                label={`Add photo ${i + 1}`}
                src={p.image}
                onChange={(v) => setPhoto(i, { image: v })}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-field">Photo No</label>
                  <input
                    className="input-field"
                    value={p.no}
                    onChange={(e) => setPhoto(i, { no: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field">Location</label>
                  <input
                    className="input-field"
                    value={p.location}
                    onChange={(e) => setPhoto(i, { location: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field">Photo Date</label>
                  <input
                    className="input-field"
                    type="date"
                    value={p.date}
                    onChange={(e) => setPhoto(i, { date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field">Time of Day</label>
                  <input
                    className="input-field"
                    type="time"
                    value={p.time}
                    onChange={(e) => setPhoto(i, { time: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="label-field">Brief Description</label>
                <textarea
                  className="input-field resize-none"
                  rows={3}
                  value={p.description}
                  onChange={(e) => setPhoto(i, { description: e.target.value })}
                />
              </div>
              <div>
                <label className="label-field">Notes</label>
                <input
                  className="input-field"
                  value={p.notes}
                  onChange={(e) => setPhoto(i, { notes: e.target.value })}
                />
              </div>
              <div>
                <label className="label-field">Photographer</label>
                <input
                  className="input-field"
                  value={p.photographer}
                  onChange={(e) =>
                    setPhoto(i, { photographer: e.target.value })
                  }
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => set({ photos: [...report.photos, emptyPhoto()] })}
            className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#ff8a3d] px-4 py-2.5 text-sm font-bold text-[#ff8a3d]"
          >
            <Plus className="h-4 w-4" /> Add photo
          </button>
        </Section>

        <Section no="16" title="Witness Statement – Employee Interview">
          <F k="wProject" label="Project Name" list="iir-m-projects" />
          <F k="wProjectNumber" label="Project Number" />
          <div className="grid grid-cols-2 gap-3">
            <F k="wDate" label="Date of Incident" type="date" />
            <F k="wTime" label="Time of Incident" type="time" />
          </div>
          <F k="wEmployee" label="Name of Employee" />
          <F k="wPosition" label="Position" />
          <F k="wId" label="ID Number" />
          <F k="wSupervisor" label="Supervisor Name" />
          <F k="wSupervisorPosition" label="Supervisor Position" />
          <F k="wInterviewer" label="Name of Interviewer" />
          <F k="wPrepDate" label="Date of Preparation" type="date" />
          <WitnessFiles files={d.witnessFiles ?? []} onChange={(witnessFiles) => setData({ witnessFiles })} />
        </Section>

        <Section no="17" title="Employee Involvement / Description of Incident">
          <F k="involvement" label="Description" type="textarea" />
        </Section>
      </div>
    </FormCtx.Provider>
  );
}

/* ---------------- small pieces ---------------- */

const MAX_WITNESS_FILE_BYTES = 8 * 1024 * 1024;

/** 16. Witness statement — attach the signed statement, photos or any document (kept in the report). */
function WitnessFiles({ files, onChange }: { files: { name: string; url: string }[]; onChange: (f: { name: string; url: string }[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const add = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError("");
    const added: { name: string; url: string }[] = [];
    for (const f of Array.from(list)) {
      if (f.size > MAX_WITNESS_FILE_BYTES) {
        setError(`${f.name} is larger than 8 MB.`);
        continue;
      }
      const url = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(r.error);
        r.readAsDataURL(f);
      });
      added.push({ name: f.name, url });
    }
    if (added.length) onChange([...files, ...added]);
    if (input.current) input.current.value = "";
  };
  return (
    <div>
      <label className="label-field">Attachments</label>
      <input ref={input} type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={(e) => add(e.target.files)} />
      {files.length > 0 && (
        <ul className="mb-2 space-y-2">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white">
              <Paperclip className="h-4 w-4 shrink-0 text-[#ff8a3d]" />
              <a href={f.url} download={f.name} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:text-[#ff8a3d]">
                {f.name}
              </a>
              <button type="button" aria-label="Remove" onClick={() => onChange(files.filter((_, k) => k !== i))} className="text-white/50 hover:text-red-400">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#ff8a3d] px-4 py-2.5 text-sm font-bold text-[#ff8a3d]"
      >
        <Paperclip className="h-4 w-4" /> Attachment
      </button>
      {error && <p className="mt-1 text-xs font-semibold text-red-400">{error}</p>}
    </div>
  );
}

const FormCtx = createContext<{
  d: IirData;
  setData: (patch: Partial<IirData>) => void;
} | null>(null);

function F({
  k,
  label,
  type = "text",
  list,
}: {
  k: StrKey;
  label: string;
  type?: FieldType;
  list?: string;
}) {
  const { d, setData } = useContext(FormCtx)!;
  return (
    <div>
      <label className="label-field">{label}</label>
      {type === "textarea" ? (
        <textarea
          className="input-field resize-none"
          rows={4}
          value={d[k]}
          onChange={(e) => setData({ [k]: e.target.value } as Partial<IirData>)}
        />
      ) : (
        <input
          className="input-field"
          type={type}
          list={list}
          value={d[k]}
          onChange={(e) => setData({ [k]: e.target.value } as Partial<IirData>)}
        />
      )}
    </div>
  );
}
function S({
  k,
  label,
  options,
}: {
  k: StrKey;
  label: string;
  options: string[];
}) {
  const { d, setData } = useContext(FormCtx)!;
  return (
    <div>
      <label className="label-field">{label}</label>
      <select
        className="input-field"
        value={d[k]}
        onChange={(e) => setData({ [k]: e.target.value } as Partial<IirData>)}
      >
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}
function Checks({
  label,
  items,
  na,
}: {
  label?: string;
  items: [BoolKey, string][];
  na?: BoolKey;
}) {
  const { d, setData } = useContext(FormCtx)!;
  return (
    <div>
      {label && <label className="label-field">{label}</label>}
      <div className="flex flex-wrap gap-2">
        {na && (
          <Chip
            on={d[na]}
            label="Not Applicable"
            onClick={() => {
              const patch: Partial<IirData> = {
                [na]: !d[na],
              } as Partial<IirData>;
              if (!d[na])
                for (const [k] of items)
                  (patch as Record<string, boolean>)[k] = false;
              setData(patch);
            }}
          />
        )}
        {items.map(([k, l]) => (
          <Chip
            key={k}
            on={d[k]}
            label={l}
            onClick={() => {
              const patch: Partial<IirData> = {
                [k]: !d[k],
              } as Partial<IirData>;
              const naKey = NA_OF[k];
              if (!d[k] && naKey)
                (patch as Record<string, boolean>)[naKey] = false;
              setData(patch);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Section({
  no,
  title,
  open = false,
  children,
}: {
  no?: string;
  title: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  const [isOpen, setOpen] = useState(open);
  return (
    <section className="card !p-0 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-start"
      >
        {no && (
          <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#f36f24] px-1.5 text-xs font-extrabold text-white">
            {no}
          </span>
        )}
        <span className="flex-1 text-[15px] font-bold text-white">{title}</span>
        <ChevronDown
          className={`h-5 w-5 text-white/70 transition ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="space-y-4 border-t border-white/10 px-4 py-4">
          {children}
        </div>
      )}
    </section>
  );
}

function ClassificationPick() {
  const { d, setData } = useContext(FormCtx)!;
  const cur = d.classifications ?? [];
  const toggle = (o: string) => setData({ classifications: cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o] });
  return (
    <div>
      <label className="label-field">Classification (you can choose more than one)</label>
      <div className="flex flex-wrap gap-2">
        {CLASSIFICATION_OPTIONS.map((o) => (
          <Chip key={o} on={cur.includes(o)} label={o} onClick={() => toggle(o)} />
        ))}
      </div>
    </div>
  );
}

function Chip({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3.5 py-2 text-[13px] font-semibold transition ${
        on
          ? "border-[#f36f24] bg-[#f36f24]/20 text-white"
          : "border-white/20 bg-white/[0.03] text-white/75"
      }`}
    >
      {on ? "✓ " : ""}
      {label}
    </button>
  );
}

function PhotoPick({
  label,
  src,
  onChange,
}: {
  label: string;
  src: string;
  onChange: (v: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      onChange(await compressImage(file));
    } catch {
      /* not an image */
    }
  };
  return (
    <div>
      <div
        role="button"
        onClick={() => input.current?.click()}
        className="relative flex h-48 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-white/20 bg-white/[0.03] text-white/70"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm font-semibold">
            <Camera className="h-8 w-8" />
            {label}
          </span>
        )}
        {src && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-red-400"
            aria-label="Remove picture"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => pick(e.target.files?.[0] ?? undefined)}
      />
    </div>
  );
}
