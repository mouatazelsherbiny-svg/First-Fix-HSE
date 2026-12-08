"use client";

/** Reports → a "Submitted" card: the list of those records, laid out like My
 *  Checklists (search, column funnels, Edit / Word / PDF on every row).
 *  /reports/list/observations · /good-practice · /kpi */

import { useEffect, useMemo, useState } from "react";
import { notFound, useParams, useRouter } from "next/navigation";
import { FileDown, FileText, Loader2, Pencil, Trash2 } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import ObservationModal from "@/components/observations/ObservationModal";
import { ColumnFilter, useColumnFilters, type FilterColumn } from "@/components/table/ColumnFilter";
import { useMonthScoped } from "@/components/table/PageMonth";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useObservations } from "@/context/ObservationsContext";
import { useProjectFilter } from "@/context/ProjectFilterContext";
import { useWeeklyKpi } from "@/context/WeeklyKpiContext";
import { exportRecordWord, type RecordKind } from "@/lib/reportRecord";
import type { DailyKpiRecord } from "@/types/dailyKpi";
import type { Observation } from "@/types/observation";

const GOOD = "Good Practice";

export default function ReportListPage() {
  const { kind } = useParams<{ kind: string }>();
  if (!["observations", "good-practice", "kpi"].includes(kind)) notFound();
  return <ProtectedRoute>{kind === "kpi" ? <KpiList /> : <ObservationList key={kind} good={kind === "good-practice"} />}</ProtectedRoute>;
}

interface Column<T> {
  key: string;
  label: string;
  get: (row: T) => string;
  /** Header funnel; dates also sort by this. */
  filter?: boolean;
  sortBy?: (row: T) => number | null;
  className?: string;
  render?: (row: T) => React.ReactNode;
}

const EN_DATE = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }); // 2026-11-05
const dateText = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : EN_DATE.format(d);
};

function ObservationList({ good }: { good: boolean }) {
  const router = useRouter();
  const { observations, isLoading, getById } = useObservations();
  const [openId, setOpenId] = useState<string | null>(null);
  // Same rule as the card's number.
  const all = useMemo(() => observations.filter((o) => (o.observationType === GOOD) === good), [observations, good]);
  const rows = useMonthScoped(all, (o) => o.createdAt);

  const columns = useMemo<Column<Observation>[]>(
    () => [
      { key: "no", label: "Report #", get: (o) => `#${o.reportNumber}`, className: "font-semibold text-brand-black whitespace-nowrap" },
      ...(good ? [] : [{ key: "type", label: "Type", get: (o: Observation) => (o.observationType === "Others" && o.observationTypeOther) || o.observationType || "", filter: true }]),
      { key: "by", label: "Reported By", get: (o) => o.inspectedBy ?? "", filter: true },
      { key: "date", label: "Date", get: (o) => dateText(o.createdAt), filter: true, sortBy: (o) => Date.parse(o.createdAt), className: "whitespace-nowrap" },
      { key: "details", label: "Details", get: (o) => o.observationDetails ?? "", render: (o) => <span className="line-clamp-2">{o.observationDetails || "—"}</span>, className: "min-w-[16rem]" },
      { key: "project", label: "Project Name", get: (o) => o.projectName, filter: true },
      ...(good
        ? []
        : [
            { key: "risk", label: "Risk", get: (o: Observation) => o.riskRating ?? "", filter: true },
            { key: "status", label: "Status", get: (o: Observation) => o.status, filter: true, className: "font-semibold text-brand-black" },
          ]),
    ],
    [good]
  );

  return (
    <>
      <RecordTable
        section={good ? GOOD : "Observations"}
        title={good ? "Good Practice Reports" : "Daily Observations"}
        kind="observation"
        rows={rows}
        columns={columns}
        isLoading={isLoading}
        onOpen={(o) => setOpenId(o.id)}
        onEdit={(o) => router.push(`/observations/${o.id}/edit`)}
      />
      {openId && getById(openId) && <ObservationModal observation={getById(openId)!} onClose={() => setOpenId(null)} />}
    </>
  );
}

const num = (v: number | undefined) => (v == null ? "" : Number(v).toLocaleString("en-US"));

const KPI_COLUMNS: Column<DailyKpiRecord>[] = [
  { key: "project", label: "Project Name", get: (r) => r.projectName, filter: true, className: "font-semibold text-brand-black" },
  { key: "date", label: "Date", get: (r) => r.date, filter: true, sortBy: (r) => Date.parse(r.date), className: "whitespace-nowrap" },
  { key: "shift", label: "Shift", get: (r) => r.shift ?? "", filter: true },
  { key: "mp", label: "Average Manpower", get: (r) => num(r.values.averageManpower) },
  { key: "mh", label: "Total Manhours", get: (r) => num(r.values.totalManhours) },
  { key: "swh", label: "Safe Work Hours", get: (r) => num(r.values.totalSafeWorkHours) },
  { key: "tbt", label: "Tool Box Talks", get: (r) => num(r.values.hseToolBoxTalk) },
  {
    key: "minutes",
    label: "Meeting Minutes",
    get: (r) => r.meetingMinutesName ?? "",
    render: (r) =>
      r.meetingMinutesUrl ? (
        <a href={r.meetingMinutesUrl} download={r.meetingMinutesName || "Meeting Minutes"} className="font-semibold text-[#ff8a3d] hover:underline">
          {r.meetingMinutesName || "Download"}
        </a>
      ) : (
        "—"
      ),
  },
];

function KpiList() {
  const router = useRouter();
  const { setProject } = useProjectFilter();
  const { dailyRecords, isLoading, deleteDailyRecord } = useWeeklyKpi();
  // Admins, and anyone given an editor right in User Management.
  const { user } = useAuth();
  const canDelete = user?.role === "admin" || !!(user?.canEditPerformance || user?.canEditAudit || user?.canEditContent);
  const remove = async (r: DailyKpiRecord) => {
    if (!window.confirm(`Delete the KPI report for ${r.projectName} (${r.date})? Its figures and attached file are removed for good.`)) return;
    try {
      await deleteDailyRecord(r.id);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Delete failed");
    }
  };
  const newest = useMemo(() => [...dailyRecords].sort((a, b) => b.date.localeCompare(a.date)), [dailyRecords]);
  const rows = useMonthScoped(newest, (r) => r.date);
  // Editing happens in the daily KPI grid, on that project and month.
  const edit = (r: DailyKpiRecord) => {
    setProject(r.projectName);
    router.push(`/reports?tab=daily&view=kpi&kpiMonth=${r.date.slice(0, 7)}`);
  };
  return <RecordTable section="KPI" title="Daily KPI Reports" kind="kpi" rows={rows} columns={KPI_COLUMNS} isLoading={isLoading} onEdit={edit} onDelete={canDelete ? remove : undefined} />;
}

const PAGE = 50;
const ACTION = "flex h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-bold text-white";

function RecordTable<T extends { id: string }>({
  section,
  title,
  kind,
  rows,
  columns,
  isLoading,
  onOpen,
  onEdit,
  onDelete,
}: {
  section: string;
  title: string;
  kind: RecordKind;
  rows: T[];
  columns: Column<T>[];
  isLoading: boolean;
  onOpen?: (row: T) => void;
  onEdit: (row: T) => void;
  /** Shows a Delete button. */
  onDelete?: (row: T) => void;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [exportingId, setExportingId] = useState("");

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => columns.some((c) => c.get(r).toLowerCase().includes(q))) : rows;
  }, [rows, columns, query]);
  const filterColumns = useMemo<FilterColumn<T>[]>(() => columns.filter((c) => c.filter).map((c) => ({ key: c.key, get: c.get, sortBy: c.sortBy })), [columns]);
  const filters = useColumnFilters(searched, filterColumns);
  const list = filters.filtered;
  useEffect(() => setPage(0), [query, list.length]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pages - 1);

  const word = async (id: string) => {
    setExportingId(id);
    try {
      await exportRecordWord(kind, id);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not make the Word file");
    } finally {
      setExportingId("");
    }
  };

  return (
    <div>
      <PageTitle section={section} title={title} back={{ href: "/reports", label: "Reports Dashboard" }} />

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="input-field max-w-sm" />
        <span className="text-sm text-brand-gray">{list.length.toLocaleString("en-US")} records</span>
      </div>

      {isLoading && rows.length === 0 ? (
        <div className="card py-16 text-center text-sm font-medium text-brand-gray">{t.common.loading}</div>
      ) : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[1100px] text-start text-sm">
            <thead>
              <tr className="border-b border-brand-border bg-brand-grayLight/50 text-xs font-semibold tracking-wide text-brand-gray">
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-3 text-start">
                    {c.filter ? <ColumnFilter label={c.label} align="start" {...filters.header(c.key)} /> : c.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-sm text-brand-gray">
                    No records match.{" "}
                    {filters.activeCount > 0 && (
                      <button type="button" onClick={filters.clearAll} className="font-semibold text-[#ff8a3d] hover:underline">
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
              {list.slice(current * PAGE, (current + 1) * PAGE).map((r) => (
                <tr
                  key={r.id}
                  onClick={onOpen && (() => onOpen(r))}
                  className={`border-b border-brand-border transition last:border-0 hover:bg-brand-grayLight/30 ${onOpen ? "cursor-pointer" : ""}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 text-brand-grayDark ${c.className ?? ""}`}>
                      {c.render ? c.render(r) : c.get(r) || "—"}
                    </td>
                  ))}
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-2">
                      <button type="button" onClick={() => onEdit(r)} title="Edit" className={`${ACTION} border-white/20 bg-white/[0.06] hover:border-[#f36f24]`}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => word(r.id)}
                        disabled={exportingId === r.id}
                        title="Download Word"
                        className={`${ACTION} border-[#2b579a]/70 bg-[#2b579a]/25 hover:bg-[#2b579a]/50 disabled:opacity-60`}
                      >
                        {exportingId === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Word
                      </button>
                      <a
                        href={`/reports/record/${kind}/${r.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Print / save as PDF"
                        className={`${ACTION} border-red-500/60 bg-red-500/15 hover:bg-red-500/30`}
                      >
                        <FileText className="h-4 w-4" /> PDF
                      </a>
                      {onDelete && (
                        <button type="button" onClick={() => onDelete(r)} title="Delete" className={`${ACTION} border-red-600 bg-red-600 hover:bg-red-700`}>
                          <Trash2 className="h-4 w-4" /> Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-sm text-white/60">
          <p>{t.common.pageOf.replace("{current}", String(current + 1)).replace("{total}", String(pages))}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} className="btn-secondary disabled:opacity-40">
              {t.common.previous}
            </button>
            <button type="button" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} className="btn-secondary disabled:opacity-40">
              {t.common.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
