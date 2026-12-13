"use client";

import { FolderOpen } from "lucide-react";
import { useProjectFilter } from "@/context/ProjectFilterContext";

/**
 * Official project names (HSE Managers list by project, Dec 2026), shown in
 * this list only. The value stays the name saved in the records, so the
 * filter still matches them.
 */
const OFFICIAL_NAMES: Record<string, string> = {
  adf: "ADF (ROSA)",
  rosa: "ADF (ROSA)",
  "al-arab hospital": "Al Arab Hospital",
  "al-madinah": "Al Madinah Airport",
  "al-qiddya hotels": "Al Qiddiya Hotels",
  "exhibition centre": "Exhibition Center",
  kkia: "KKIA (AUP/SILZ)",
  "kkia (aup)": "KKIA (AUP/SILZ)",
  "kkia (silz)": "KKIA (AUP/SILZ)",
  nursery: "Nursery (J267)",
  p05: "SED P05 (J260 - J261)",
  p06: "P06 (J233)",
  p09: "P09 (J235)",
  rosewood: "Rosewood",
  wellness: "Wellness",
  "six sense": "Six Sense Hotel",
};
const label = (p: string) => OFFICIAL_NAMES[p.trim().toLowerCase()] ?? p;

/** The project picker at the top of every signed-in page (each page keeps its own choice). */
export default function ProjectFilter({ className = "" }: { className?: string }) {
  const { project, setProject, projects, locked } = useProjectFilter();

  return (
    <label className={`flex items-center gap-2 text-sm font-medium text-brand-grayDark ${className}`}>
      <FolderOpen className="h-4 w-4 text-brand-orange" />
      PROJECT
      <select
        value={project}
        onChange={(e) => setProject(e.target.value)}
        disabled={locked}
        title={locked ? "You see your own project only" : undefined}
        // Black box with white text on every page; the open list is dark too.
        className={`input-field !w-auto min-w-[12rem] !rounded-xl !border-white/25 !bg-black !py-2 !text-white [color-scheme:dark] ${project ? "!border-brand-orange font-semibold" : ""}`}
        style={{ backgroundColor: "#000", color: "#fff" }}
      >
        {!locked && (
          <option value="" style={{ backgroundColor: "#000", color: "#fff" }}>
            All Projects
          </option>
        )}
        {projects.map((p) => (
          <option key={p} value={p} style={{ backgroundColor: "#000", color: "#fff" }}>
            {label(p)}
          </option>
        ))}
      </select>
    </label>
  );
}
