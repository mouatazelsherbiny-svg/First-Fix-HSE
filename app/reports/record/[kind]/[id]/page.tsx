"use client";

/** PDF view of one observation / good practice / daily KPI record. Opens the
 *  print dialog once its pictures have loaded. */

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import { loadRecordReport, type RecordReport } from "@/lib/reportRecord";

export default function RecordPrintPage() {
  return (
    <ProtectedRoute bare>
      <RecordPrint />
    </ProtectedRoute>
  );
}

const TD: React.CSSProperties = { border: "1px solid #d1d5db", padding: "6px 10px", textAlign: "left", verticalAlign: "top" };
const LABEL: React.CSSProperties = { ...TD, background: "#f3f4f6", fontWeight: 700, width: "32%" };
const H2: React.CSSProperties = { color: "#F36F24", fontWeight: 700, fontSize: 16, margin: "18px 0 6px" };

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <tbody>
        {rows.map(([a, b]) => (
          <tr key={a} style={{ breakInside: "avoid" }}>
            <th style={LABEL}>{a}</th>
            <td style={TD}>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RecordPrint() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const [report, setReport] = useState<RecordReport | null>(null);
  const [error, setError] = useState("");
  const printed = useRef(false);

  useEffect(() => {
    loadRecordReport(kind === "kpi" ? "kpi" : "observation", id)
      .then(setReport)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the report"));
  }, [kind, id]);

  useEffect(() => {
    if (!report || printed.current) return;
    printed.current = true;
    document.title = report.fileName;
    Promise.all(Array.from(document.images).map((im) => (im.complete ? null : new Promise((r) => (im.onload = im.onerror = r))))).then(() => setTimeout(() => window.print(), 400));
  }, [report]);

  return (
    <div className="rec-root" style={{ background: "#e5e7eb", minHeight: "100vh", padding: "16px 0", color: "#111" }}>
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print {
          .rec-root { background: #fff !important; padding: 0 !important; }
          .rec-noprint { display: none !important; }
          .rec-paper { box-shadow: none !important; width: auto !important; padding: 0 !important; }
          html, body { background: #fff !important; }
        }
      `}</style>
      <div className="rec-noprint" style={{ width: "210mm", maxWidth: "100%", margin: "0 auto 12px", textAlign: "right" }}>
        <button type="button" onClick={() => window.print()} style={{ background: "#F36F24", color: "#fff", fontWeight: 700, padding: "8px 18px", borderRadius: 10, fontSize: 14 }}>
          Print / Save as PDF
        </button>
      </div>
      {error && <p style={{ textAlign: "center", color: "#b91c1c" }}>{error}</p>}
      {report && (
        <div className="rec-paper" style={{ width: "210mm", maxWidth: "100%", margin: "0 auto", background: "#fff", padding: "14mm", boxShadow: "0 4px 24px rgba(0,0,0,0.15)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "3px solid #F36F24", paddingBottom: 10, marginBottom: 14 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>{report.title}</h1>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-icon.png" alt="First Fix" style={{ height: 70 }} />
          </div>
          <Rows rows={report.fields} />
          {report.tables.map((t) => (
            <section key={t.title}>
              <h2 style={H2}>{t.title}</h2>
              <Rows rows={t.rows} />
            </section>
          ))}
          {report.texts.map(([label, text]) => (
            <section key={label}>
              <h2 style={H2}>{label}</h2>
              <p style={{ whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.5 }}>{text}</p>
            </section>
          ))}
          {report.photos.map((p) => (
            <section key={p.label}>
              <h2 style={H2}>{p.label}</h2>
              <div style={{ display: "grid", gridTemplateColumns: p.urls.length > 1 ? "1fr 1fr" : "1fr", gap: 10 }}>
                {p.urls.map((u, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={u} alt="" style={{ width: "100%", maxHeight: "110mm", objectFit: "contain", border: "1px solid #e5e7eb", breakInside: "avoid" }} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
