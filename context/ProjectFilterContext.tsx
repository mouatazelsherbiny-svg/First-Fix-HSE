"use client";

/**
 * App-wide project filter.
 *
 * Each section of the app (Observations, Incidents, PMV, …) keeps its own
 * selection ("All Projects" or a single project): picking a project on one
 * page does not change the others.
 * The data providers (Observations, Incidents/FICC, Weekly KPI, Permits,
 * Checklists, HSE Passport) read it and hand pages only the matching rows,
 * so every card, chart and table follows the filter without page changes.
 * Look-ups by id (getById) still search all rows so detail pages keep working.
 *
 * The choices are remembered per browser (localStorage, best-effort).
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { PROJECTS } from "@/lib/mockData";
import { projectName } from "@/lib/projectNames";
import { useAuth } from "@/context/AuthContext";

const STORAGE_KEY = "ff.projectFilterBySection";

interface ProjectFilterValue {
  /** "" means all projects. */
  project: string;
  setProject: (p: string) => void;
  /** Every project name seen in the data, plus the standard project list. */
  projects: string[];
  /** Data providers report the project names they loaded. */
  addProjects: (names: (string | null | undefined)[]) => void;
  /** True when the signed-in user may only see their own project (the filter is fixed to it). */
  locked: boolean;
}

const ProjectFilterContext = createContext<ProjectFilterValue | null>(null);

export function ProjectFilterProvider({ children }: { children: React.ReactNode }) {
  // "/observations/123" → "observations": a page and its detail pages share one choice.
  const pathname = usePathname() ?? "/";
  const section = pathname.split("/")[1] || "home";
  const [bySection, setBySection] = useState<Record<string, string>>({});
  const [known, setKnown] = useState<Set<string>>(() => new Set(PROJECTS));

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setBySection(JSON.parse(saved) as Record<string, string>);
    } catch {
      /* storage unavailable — default to all projects */
    }
  }, []);

  // Everyone except admins and people allowed to see all projects is held to their own project.
  const { user } = useAuth();
  const own = user ? projectName(user.project) || user.project || "—" : "";
  const mine = user ? [own, ...(user.extraProjects ?? []).map((x) => projectName(x) || x)].filter((x, i, a) => x && a.indexOf(x) === i) : [];
  const several = mine.length > 1;
  const lockedTo = user && !user.canViewAll && section !== "hse-passport" && !several ? own : null;
  const project = lockedTo ?? bySection[section] ?? "";

  const setProject = useCallback(
    (p: string) => {
      if (lockedTo) return;
      setBySection((prev) => {
        const next = { ...prev };
        if (p) next[section] = p;
        else delete next[section];
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [section, lockedTo]
  );

  const addProjects = useCallback((names: (string | null | undefined)[]) => {
    setKnown((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const n of names) {
        const v = projectName(n);
        if (v && !next.has(v)) {
          next.add(v);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const projects = useMemo(
    () => (lockedTo ? [lockedTo] : user && !user.canViewAll && several ? mine : Array.from(known).sort((a, b) => a.localeCompare(b))),
    [known, lockedTo, several, mine.join("|"), user?.canViewAll]
  );

  const value = useMemo(
    () => ({ project, setProject, projects, addProjects, locked: !!lockedTo }),
    [project, setProject, projects, addProjects, lockedTo]
  );

  return <ProjectFilterContext.Provider value={value}>{children}</ProjectFilterContext.Provider>;
}

export function useProjectFilter() {
  const ctx = useContext(ProjectFilterContext);
  if (!ctx) throw new Error("useProjectFilter must be used within a ProjectFilterProvider");
  return ctx;
}

/**
 * Returns `rows` narrowed to the selected project, and reports the rows'
 * project names so they appear in the filter's options.
 */
export function useProjectScoped<T>(rows: T[], projectOf: (row: T) => string | null | undefined): T[] {
  const { project, addProjects } = useProjectFilter();

  useEffect(() => {
    addProjects(rows.map(projectOf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, addProjects]);

  return useMemo(
    () => {
      if (!project) return rows;
      const want = project.trim().toLowerCase();
      return rows.filter((r) => projectName(projectOf(r)).trim().toLowerCase() === want);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, project]
  );
}
