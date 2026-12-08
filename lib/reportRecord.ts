"use client";

/** One submitted record (observation, good practice or daily KPI) as a printable
 *  report: the same content goes to the PDF view and to Word. */

import { supabase } from "@/lib/supabaseClient";
import { DAILY_KPI_SECTIONS } from "@/types/dailyKpi";

export type RecordKind = "observation" | "kpi";

export interface RecordReport {
  title: string;
  /** File name without extension. */
  fileName: string;
  fields: [string, string][];
  /** KPI: one table per section. */
  tables: { title: string; rows: [string, string][] }[];
  texts: [string, string][];
  photos: { label: string; urls: string[] }[];
}

const day = (v: string | null | undefined) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
};
const safe = (s: string) => s.replace(/[^\p{L}\p{N}._ -]+/gu, "").trim().replace(/\s+/g, "_");

async function observationReport(id: string): Promise<RecordReport> {
  const [row, linked] = await Promise.all([
    supabase.from("observations").select("*").eq("id", id).maybeSingle(),
    supabase.from("observation_photos").select("photo_type,storage_path").eq("observation_id", id).order("created_at"),
  ]);
  if (row.error) throw new Error(row.error.message);
  const o = row.data;
  if (!o) throw new Error("Observation not found.");

  const files = linked.data ?? [];
  const signed = files.length ? (await supabase.storage.from("observation-photos").createSignedUrls(files.map((f) => f.storage_path as string), 3600)).data ?? [] : [];
  const urls = (closeOut: boolean) =>
    files.filter((f) => (f.photo_type === "close_out") === closeOut).flatMap((f) => signed.find((s) => s.path === f.storage_path)?.signedUrl ?? []);

  const good = o.observation_type === "Good Practice";
  const name = good ? "Good Practice" : "Observation";
  return {
    title: `HSE ${name} Report`,
    fileName: safe(`${name} ${o.report_number} ${o.project_name}`),
    fields: [
      ["Report No.", `#${o.report_number}`],
      ["Date", day(o.created_at)],
      ["Project", o.project_name || "—"],
      ["Type", (o.observation_type === "Others" && o.observation_type_other) || o.observation_type || "—"],
      ["Classification", o.classification || "—"],
      ["Risk Rating", o.risk_rating || "—"],
      ["Reported By", o.inspected_by || "—"],
      ["Status", o.status || "—"],
    ],
    tables: [],
    texts: [
      ["Details", o.observation_details || "—"],
      ...((o.close_out_details ? [["Close-out Details", o.close_out_details]] : []) as [string, string][]),
    ],
    photos: [
      { label: "Photos", urls: [...(o.observation_photos ?? []), ...urls(false)] },
      { label: "Close-out Photos", urls: [...(o.close_out_photos ?? []), ...urls(true)] },
    ].filter((p) => p.urls.length),
  };
}

async function kpiReport(id: string): Promise<RecordReport> {
  const { data: r, error } = await supabase.from("daily_kpi_records").select("id,project_name,date,values,shift,meeting_minutes_name").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!r) throw new Error("KPI record not found.");
  const values = (r.values ?? {}) as Record<string, number>;
  return {
    title: "Daily KPI Report",
    fileName: safe(`KPI ${r.project_name} ${r.date}`),
    fields: [
      ["Project", r.project_name],
      ["Date", day(r.date)],
      ["Shift", r.shift || "—"],
      ["Meeting Minutes", r.meeting_minutes_name || "—"],
    ],
    tables: DAILY_KPI_SECTIONS.map((s) => ({
      title: s.title,
      rows: s.rows.filter((x) => x.key !== "shift").map((x) => [x.label, values[x.key] == null ? "—" : Number(values[x.key]).toLocaleString("en-US")] as [string, string]),
    })),
    texts: [],
    photos: [],
  };
}

export const loadRecordReport = (kind: RecordKind, id: string) => (kind === "kpi" ? kpiReport(id) : observationReport(id));

/* ---------------- Word ---------------- */

async function jpeg(src: string) {
  try {
    const bmp = await createImageBitmap(await (await fetch(src)).blob());
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? { data: new Uint8Array(await blob.arrayBuffer()), w: canvas.width, h: canvas.height } : null;
  } catch {
    return null; // a photo that can't be read is left out
  }
}

export async function exportRecordWord(kind: RecordKind, id: string) {
  const r = await loadRecordReport(kind, id);
  const { AlignmentType, Document, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } = await import("docx");
  const W = 9600;
  const para = (text: string, o: { bold?: boolean; size?: number; color?: string; after?: number } = {}) =>
    new Paragraph({
      spacing: { after: o.after ?? 0 },
      children: text.split("\n").map((line, i) => new TextRun({ text: line, break: i ? 1 : 0, bold: o.bold, size: o.size ?? 22, color: o.color, font: "Calibri" })),
    });
  const cell = (text: string, label: boolean, w: number) =>
    new TableCell({
      width: { size: w, type: WidthType.DXA },
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      shading: label ? { type: ShadingType.CLEAR, color: "auto", fill: "F3F4F6" } : undefined,
      children: [para(text, { bold: label })],
    });
  const table = (rows: [string, string][]) =>
    new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [3200, W - 3200], rows: rows.map(([a, b]) => new TableRow({ children: [cell(a, true, 3200), cell(b, false, W - 3200)] })) });
  const heading = (t: string) => para(t, { bold: true, size: 26, color: "F36F24", after: 80 });

  const logo = await jpeg("/logo-icon.png");
  const photoParts = await Promise.all(r.photos.map(async (p) => ({ label: p.label, imgs: (await Promise.all(p.urls.map(jpeg))).filter((x) => x !== null) })));
  const gap = () => para("", { size: 12 });
  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 1100, right: 1100 } } },
        children: [
          ...(logo ? [new Paragraph({ children: [new ImageRun({ type: "jpg", data: logo.data, transformation: { width: Math.round((70 * logo.w) / logo.h), height: 70 } })] })] : []),
          para(r.title, { bold: true, size: 36, after: 160 }),
          table(r.fields),
          ...r.tables.flatMap((t) => [gap(), heading(t.title), table(t.rows)]),
          ...r.texts.flatMap(([l, t]) => [gap(), heading(l), para(t)]),
          ...photoParts.flatMap((p) =>
            p.imgs.length
              ? [
                  gap(),
                  heading(p.label),
                  ...p.imgs.map((i) => {
                    const k = Math.min(440 / i.w, 330 / i.h);
                    return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: "jpg", data: i.data, transformation: { width: Math.round(i.w * k), height: Math.round(i.h * k) } })] });
                  }),
                ]
              : []
          ),
        ],
      },
    ],
  });
  const url = URL.createObjectURL(await Packer.toBlob(doc));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.fileName}.docx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
