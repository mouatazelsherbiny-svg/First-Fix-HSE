"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import { Observation } from "@/types/observation";
import { supabase, getCurrentUserId, fetchAllRows } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { deleteCache, readCache, writeCache } from "@/lib/rowCache";
import { useProjectScoped } from "@/context/ProjectFilterContext";

interface ObservationsContextValue {
  observations: Observation[];
  isLoading: boolean;
  getById: (id: string) => Observation | undefined;
  addObservation: (
    obs: Omit<Observation, "id" | "reportNumber" | "createdAt" | "updatedAt">
  ) => Promise<Observation>;
  updateObservation: (id: string, patch: Partial<Observation>) => Promise<void>;
  /** Admin only (enforced by RLS): removes the observation, its photo rows
   * (FK cascade) and, best-effort, its files in the observation-photos bucket. */
  deleteObservation: (id: string) => Promise<void>;
  /** Fetch the in-row photos (observation_photos / close_out_photos) of these
   *  observations — the list itself is downloaded without them (they were
   *  ~60 MB of the ~70 MB the app loaded on every page). Resolves when they
   *  are in state; already-loaded ids are skipped. */
  loadInlinePhotos: (ids: string[]) => Promise<void>;
}

/** Everything the list needs — no photo arrays. */
const LIST_COLUMNS =
  "id,report_number,project_name,observation_type,observation_type_other,observation_details,classification,risk_rating,close_out_details,status,inspected_by,created_at,updated_at,photo_count,close_out_photo_count";

const ObservationsContext = createContext<ObservationsContextValue | undefined>(
  undefined
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapRow(row: any): Observation {
  return {
    id: row.id,
    reportNumber: row.report_number,
    projectName: row.project_name,
    observationType: row.observation_type,
    observationTypeOther: row.observation_type_other ?? undefined,
    observationDetails: row.observation_details,
    classification: row.classification,
    riskRating: row.risk_rating,
    observationPhotos: row.observation_photos ?? [],
    closeOutPhotos: row.close_out_photos ?? [],
    photoCount: row.photo_count ?? (row.observation_photos ?? []).length,
    closeOutPhotoCount: row.close_out_photo_count ?? (row.close_out_photos ?? []).length,
    // A row fetched with all columns (insert / update / single) carries its photos.
    photosLoaded: "observation_photos" in row,
    closeOutDetails: row.close_out_details ?? "",
    status: row.status,
    inspectedBy: row.inspected_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function ObservationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [observations, setObservations] = useState<Observation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const observationsRef = useRef<Observation[]>([]);
  observationsRef.current = observations;
  const loadedPhotoIds = useRef(new Set<string>());

  // Gated on `user` (only set once AuthContext confirms a signed-in AND
  // approved account — context/AuthContext.tsx). This provider is mounted
  // at the app root (app/layout.tsx), above ProtectedRoute, so it used to
  // fire on every page load — including the public landing page — with
  // whatever session happened to be in the browser, regardless of approval.
  // RLS (is_approved_user()) now blocks that data at the database level
  // too, but this stops the app from even asking while pending/signed out.
  useEffect(() => {
    if (!user) {
      setObservations([]);
      setIsLoading(false);
      return;
    }
    let active = true;
    setIsLoading(true);
    let fresh = false;
    const cacheKey = `observations:v2:${user.id}`;
    // The old cache held every photo too (~70 MB) — drop it.
    deleteCache(`observations:${user.id}`);
    // Show the copy saved on this device straight away (if any), then
    // replace it with fresh data from the server.
    readCache<Observation>(cacheKey).then((cached) => {
      if (!active || fresh || !cached) return;
      setObservations(cached);
      setIsLoading(false);
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchAllRows<any>("observations", (q) =>
      q.select(LIST_COLUMNS).order("created_at", { ascending: false }).order("id")
    )
      .then((data) => {
        if (!active) return;
        fresh = true;
        const rows = data.map(mapRow);
        setObservations(rows);
        writeCache(cacheKey, rows);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const scopedObservations = useProjectScoped(observations, (o) => o.projectName);

  // In-row photos, fetched on demand (see loadInlinePhotos).
  const loadInlinePhotos = useCallback(async (ids: string[]) => {
    const want = ids.filter((id) => {
      if (loadedPhotoIds.current.has(id)) return false;
      const o = observationsRef.current.find((x) => x.id === id);
      return !o || ((o.photoCount ?? 0) > 0 || (o.closeOutPhotoCount ?? 0) > 0) && !o.photosLoaded;
    });
    if (want.length === 0) return;
    want.forEach((id) => loadedPhotoIds.current.add(id));
    for (let i = 0; i < want.length; i += 10) {
      const chunk = want.slice(i, i + 10);
      const { data, error } = await supabase.from("observations").select("id,observation_photos,close_out_photos").in("id", chunk);
      if (error || !data) {
        chunk.forEach((id) => loadedPhotoIds.current.delete(id));
        continue;
      }
      const byId = new Map(data.map((r) => [r.id as string, r]));
      setObservations((prev) =>
        prev.map((o) => {
          const r = byId.get(o.id);
          return r ? { ...o, observationPhotos: r.observation_photos ?? [], closeOutPhotos: r.close_out_photos ?? [], photosLoaded: true } : o;
        })
      );
    }
  }, []);

  const value = useMemo<ObservationsContextValue>(
    () => ({
      observations: scopedObservations,
      isLoading,
      getById: (id: string) => observations.find((o) => o.id === id),
      addObservation: async (obs) => {
        const created_by = await getCurrentUserId();
        const { data, error } = await supabase
          .from("observations")
          .insert({
            project_name: obs.projectName,
            observation_type: obs.observationType,
            observation_type_other: obs.observationTypeOther ?? null,
            observation_details: obs.observationDetails,
            classification: obs.classification,
            risk_rating: obs.riskRating,
            observation_photos: obs.observationPhotos,
            close_out_photos: obs.closeOutPhotos,
            close_out_details: obs.closeOutDetails,
            status: obs.status,
            inspected_by: obs.inspectedBy,
            created_by,
          })
          .select()
          .single();

        if (error || !data) {
          throw new Error(error?.message ?? "Failed to create observation");
        }
        const newObs = mapRow(data);
        setObservations((prev) => [newObs, ...prev]);
        return newObs;
      },
      updateObservation: async (id, patch) => {
        const payload: Record<string, unknown> = {};
        if (patch.status !== undefined) payload.status = patch.status;
        if (patch.closeOutDetails !== undefined)
          payload.close_out_details = patch.closeOutDetails;
        if (patch.closeOutPhotos !== undefined)
          payload.close_out_photos = patch.closeOutPhotos;

        const { data, error } = await supabase
          .from("observations")
          .update(payload)
          .eq("id", id)
          .select()
          .single();

        if (error || !data) {
          throw new Error(error?.message ?? "Failed to update observation");
        }
        const updated = mapRow(data);
        setObservations((prev) => prev.map((o) => (o.id === id ? updated : o)));
      },
      deleteObservation: async (id) => {
        // Collect the photo files first: the photo rows go with the cascade.
        const { data: photoRows } = await supabase
          .from("observation_photos")
          .select("storage_path")
          .eq("observation_id", id);
        const paths: string[] = [];
        for (const r of photoRows ?? []) {
          const sp = r.storage_path as string;
          if (!sp) continue;
          paths.push(sp);
          if (sp.startsWith("sharepoint/")) paths.push(sp.replace("sharepoint/", "sharepoint-thumbs/"));
        }

        const { data, error } = await supabase
          .from("observations")
          .delete()
          .eq("id", id)
          .select("id");
        if (error) throw new Error(error.message);
        // RLS hides a refused delete as "0 rows" rather than an error.
        if (!data || data.length === 0) {
          throw new Error("Delete was not allowed (admin only).");
        }

        if (paths.length > 0) {
          try {
            await supabase.storage.from("observation-photos").remove(paths);
          } catch {
            /* files left behind are harmless; the record is gone */
          }
        }
        setObservations((prev) => prev.filter((o) => o.id !== id));
      },
      loadInlinePhotos,
    }),
    [observations, scopedObservations, isLoading, loadInlinePhotos]
  );

  return (
    <ObservationsContext.Provider value={value}>
      {children}
    </ObservationsContext.Provider>
  );
}

export function useObservations() {
  const ctx = useContext(ObservationsContext);
  if (!ctx) {
    throw new Error(
      "useObservations must be used within an ObservationsProvider"
    );
  }
  return ctx;
}
