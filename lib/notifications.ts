import { PermitToWork } from "@/types/permit";
import { PPERecord } from "@/types/hsePassport";
import { EmployeeRecord } from "@/lib/mockData";
import { ChecklistSubmission } from "@/types/checklistSubmission";
import { Incident } from "@/types/incident";
import { WeeklyKpiRecord } from "@/types/weeklyKpi";
import { DailyKpiRecord } from "@/types/dailyKpi";
import { getPermitProgress } from "@/lib/permitProgress";
import type { IirTask } from "@/lib/useMyIirTasks";
import { TranslationShape } from "@/lib/i18n";

export interface AppNotification {
  id: string;
  text: string;
  tone: "red" | "amber" | "blue";
  /** Page it opens when clicked. */
  href?: string;
}

/** Must match every `key` in lib/checklists/*.ts (and CHECKLIST_PAGES in
 *  app/dashboard/page.tsx) — the 4 Monthly Checklist templates. */
const CHECKLIST_KEYS = ["environmental", "fireAssessment", "safetyHealth", "tcEnergization"];
const CHECKLIST_NAMES: Record<string, string> = {
  safetyHealth: "Health & Safety Checklist",
  environmental: "Environmental Checklist",
  tcEnergization: "T&C and Energization Checklist",
  fireAssessment: "Fire Assessment Checklist",
};

/** Local YYYY-MM-DD. */
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Builds the short, real-data notification list shown in the Topbar bell.
 * Every entry reflects something actually true right now in the user's own
 * project data — nothing here is a placeholder or a static example.
 */
export function buildNotifications({
  t,
  project,
  permits,
  employees,
  ppeRecords,
  expiredTrainingCount,
  checklistSubmissions,
  incidents,
  dailyKpi = [],
  weeklyKpi = [],
  iirTasks = [],
  mobile = false,
}: {
  t: TranslationShape;
  project: string;
  permits: PermitToWork[];
  employees: EmployeeRecord[];
  ppeRecords: PPERecord[];
  expiredTrainingCount: number;
  checklistSubmissions: ChecklistSubmission[];
  incidents: Incident[];
  /** Daily KPI entries (to flag today's if it hasn't been entered). */
  dailyKpi?: DailyKpiRecord[];
  /** Weekly KPI rows (uploaded, or totalled from daily entries). */
  weeklyKpi?: WeeklyKpiRecord[];
  /** FICCs whose IIR this user was asked to upload. */
  iirTasks?: IirTask[];
  /** Phone app: the IIR link opens the phone app's IIR page. */
  mobile?: boolean;
}): AppNotification[] {
  const notifications: AppNotification[] = [];
  const now = Date.now();

  // First: Incident Reports this person was asked for in "Add FICC" (48 hours).
  for (const task of iirTasks) {
    const due = task.dueAt ? new Date(task.dueAt).getTime() : NaN;
    const late = due <= now;
    const hours = Number.isNaN(due) ? 48 : Math.max(1, Math.ceil((due - now) / (60 * 60 * 1000)));
    notifications.push({
      id: `iir-task-${task.id}`,
      text: (late ? t.topbar.iirAssignedOverdue : t.topbar.iirAssigned)
        .replace("{number}", String(task.incidentNumber))
        .replace("{project}", [task.projectName, task.category].filter(Boolean).join(" · "))
        .replace("{hours}", String(hours)),
      tone: late ? "red" : "amber",
      href: mobile ? `/m/reports/iir?ficc=${task.id}` : `/iir/new?ficc=${task.id}`,
    });
  }

  // Permits currently "In Progress" that are ending within 2 hours, or
  // already past their scheduled end time and still awaiting manual closure.
  const permitsNeedingAttention = permits.filter((p) => {
    if (p.projectName !== project) return false;
    if (getPermitProgress(p) !== "In Progress") return false;
    if (!p.endDate) return false;
    const end = new Date(`${p.endDate}T${p.endTime || "23:59"}`).getTime();
    if (Number.isNaN(end)) return false;
    return end - now <= TWO_HOURS_MS;
  });
  if (permitsNeedingAttention.length > 0) {
    notifications.push({
      id: "permits-attention",
      text: t.topbar.permitsNeedingAttention.replace(
        "{count}",
        String(permitsNeedingAttention.length)
      ),
      tone: "red",
    });
  }

  const projectEmployeeIds = new Set(
    employees.filter((e) => e.project === project).map((e) => e.id)
  );

  // PPE due for replacement within the next 14 days (or already overdue).
  const ppeDue = ppeRecords.filter((r) => {
    if (!projectEmployeeIds.has(r.employeeId)) return false;
    if (!r.replacementDueDate) return false;
    const due = new Date(r.replacementDueDate).getTime();
    if (Number.isNaN(due)) return false;
    return due - now <= FOURTEEN_DAYS_MS;
  });
  if (ppeDue.length > 0) {
    notifications.push({
      id: "ppe-due",
      text: t.topbar.ppeReplacementDue.replace("{count}", String(ppeDue.length)),
      tone: "amber",
    });
  }

  // Training records already marked Expired (company-wide count from the
  // training summary — the records themselves are no longer loaded).
  if (expiredTrainingCount > 0) {
    notifications.push({
      id: "training-expired",
      text: t.topbar.trainingExpired.replace("{count}", String(expiredTrainingCount)),
      tone: "red",
    });
  }

  // Reports still to be uploaded for the user's project, by how often they
  // are due. Each line disappears as soon as that report is uploaded.
  const nowDate = new Date();

  // Site projects only — Head Office has no site reports to upload.
  const isSite = !!project && project !== "Head Office";

  // Daily — today's Daily KPI (Friday is the weekly day off).
  const today = ymd(nowDate);
  if (isSite && nowDate.getDay() !== 5 && !dailyKpi.some((d) => d.projectName === project && d.date === today)) {
    notifications.push({
      id: "daily-kpi-missing",
      text: t.topbar.dailyKpiMissing.replace("{date}", today),
      tone: "amber",
    });
  }

  // Weekly — the Weekly KPI of last week (Sunday–Saturday, so it ended last Saturday).
  const lastSat = new Date(nowDate);
  lastSat.setDate(nowDate.getDate() - ((nowDate.getDay() + 1) % 7 || 7));
  const lastSun = new Date(lastSat);
  lastSun.setDate(lastSat.getDate() - 6);
  const [wFrom, wTo] = [ymd(lastSun), ymd(lastSat)];
  const hasLastWeek = weeklyKpi.some((r) => r.projectName === project && !!r.date && r.date.slice(0, 10) >= wFrom && r.date.slice(0, 10) <= wTo);
  if (isSite && !hasLastWeek) {
    notifications.push({
      id: "weekly-kpi-missing",
      text: t.topbar.weeklyKpiMissing.replace("{date}", wTo),
      tone: "amber",
    });
  }

  // Monthly — each of the 4 Monthly Checklists not yet submitted this month.
  const submittedKeysThisMonth = new Set(
    checklistSubmissions
      .filter((s) => {
        if (s.projectName !== project) return false;
        const d = new Date(s.inspectionDate || s.createdAt);
        return (
          d.getMonth() === nowDate.getMonth() && d.getFullYear() === nowDate.getFullYear()
        );
      })
      .map((s) => s.templateKey)
  );
  const monthName = nowDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  (isSite ? CHECKLIST_KEYS : []).filter((k) => !submittedKeysThisMonth.has(k)).forEach((k) => {
    notifications.push({
      id: `checklist-missing-${k}`,
      text: t.topbar.checklistMissing.replace("{name}", CHECKLIST_NAMES[k] ?? k).replace("{month}", monthName),
      tone: "blue",
    });
  });

  // FICC submissions whose 48h IIR window has passed with no IIR filed yet
  // (iir_status still "Open" and iir_due_at in the past). See
  // context/IncidentsContext.tsx's submitFicc() for how the deadline is set
  // and app/ficc/page.tsx for where the IIR itself gets submitted.
  const overdueIir = incidents.filter((i) => {
    if (i.projectName !== project) return false;
    if (!i.iirDueAt || i.iirStatus !== "Open") return false;
    const due = new Date(i.iirDueAt).getTime();
    if (Number.isNaN(due)) return false;
    return due <= now;
  });
  if (overdueIir.length > 0) {
    notifications.push({
      id: "iir-overdue",
      text: t.topbar.iirOverdue.replace("{count}", String(overdueIir.length)),
      tone: "red",
    });
  }

  return notifications;
}
