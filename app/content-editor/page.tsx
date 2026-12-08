"use client";

/** Add, edit, reorder and delete the home page's HSE News and Good Practices.
 *  For admins and people with the "Content Editor" right (User Management). */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabaseClient";
import { fetchPosts, removePostImage, uploadPostImage, type DashboardPost, type PostKind } from "@/lib/dashboardPosts";

const KINDS: { kind: PostKind; label: string }[] = [
  { kind: "news", label: "HSE News" },
  { kind: "good_practice", label: "Good Practices" },
];
const DENIED = "Not saved — you don't have the Content Editor right.";

export default function ContentEditorPage() {
  return (
    <ProtectedRoute hideProjectFilter>
      <ContentEditor />
    </ProtectedRoute>
  );
}

function ContentEditor() {
  const { user } = useAuth();
  const canEdit = !!user?.canEditContent;
  const [kind, setKind] = useState<PostKind>("news");
  const [posts, setPosts] = useState<DashboardPost[] | null>(null);
  const [editing, setEditing] = useState<DashboardPost | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setPosts(await fetchPosts());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the posts");
    }
  }, []);

  useEffect(() => {
    if (canEdit) load();
  }, [canEdit, load]);

  if (!canEdit) {
    return (
      <div className="card py-16 text-center text-sm font-medium text-brand-gray">
        You need the Content Editor right to open this page. Ask an admin.
      </div>
    );
  }

  const list = (posts ?? []).filter((p) => p.kind === kind);

  const move = async (index: number, step: number) => {
    const next = [...list];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setBusy(true);
    setError("");
    const results = await Promise.all(
      next.map((p, i) => supabase.from("dashboard_posts").update({ sort_order: i + 1 }).eq("id", p.id).select("id"))
    );
    const bad = results.find((r) => r.error || !r.data?.length);
    if (bad) setError(bad.error?.message ?? DENIED);
    await load();
    setBusy(false);
  };

  const remove = async (p: DashboardPost) => {
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    setBusy(true);
    setError("");
    const { data, error: e } = await supabase.from("dashboard_posts").delete().eq("id", p.id).select("id");
    if (e || !data?.length) setError(e?.message ?? DENIED);
    else if (!posts?.some((x) => x.id !== p.id && x.image === p.image)) await removePostImage(p.image);
    await load();
    setBusy(false);
  };

  const iconBtn = "flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-brand-orange disabled:opacity-30";

  return (
    <div>
      <PageTitle section="Home Page" title="Content Editor">
        <Link href="/incidents#ficc" className="btn-secondary gap-2">
          <ImagePlus className="h-4 w-4" /> FICC Photos
        </Link>
        <button type="button" onClick={() => setEditing("new")} className="btn-primary gap-2">
          <Plus className="h-4 w-4" /> Add
        </button>
      </PageTitle>

      <div className="mb-4 flex gap-2">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            onClick={() => setKind(k.kind)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k.kind ? "bg-brand-orange text-brand-onAccent" : "bg-white/10 text-white/80"}`}
          >
            {k.label} ({(posts ?? []).filter((p) => p.kind === k.kind).length})
          </button>
        ))}
      </div>
      {error && <p className="mb-3 text-sm font-medium text-red-400">{error}</p>}
      {!posts && !error && <p className="text-sm text-brand-gray">Loading…</p>}
      {posts && list.length === 0 && <p className="card py-10 text-center text-sm text-brand-gray">Nothing here yet. Click Add.</p>}

      <ul className="space-y-3">
        {list.map((p, i) => (
          <li key={p.id} className="card flex flex-wrap items-center gap-4 !p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt="" className="h-20 w-32 rounded-lg object-cover" style={{ objectPosition: p.position ?? "center" }} />
            <div className="min-w-[12rem] flex-1">
              <p className="text-sm font-bold text-brand-black">{p.title}</p>
              {p.details && <p className="mt-0.5 line-clamp-2 text-xs text-brand-grayDark">{p.details}</p>}
              <p className="mt-1 text-xs text-brand-gray">{[p.project, p.post_date].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" aria-label="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)} className={iconBtn}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" disabled={busy || i === list.length - 1} onClick={() => move(i, 1)} className={iconBtn}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label="Edit" disabled={busy} onClick={() => setEditing(p)} className={iconBtn}><Pencil className="h-4 w-4" /></button>
              <button type="button" aria-label="Delete" disabled={busy} onClick={() => remove(p)} className={`${iconBtn} !text-red-400`}><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>

      {editing && (
        <PostForm
          post={editing === "new" ? null : editing}
          kind={kind}
          nextOrder={Math.max(0, ...list.map((p) => p.sort_order)) + 1}
          imageShared={(url) => !!posts?.some((x) => x !== editing && x.image === url)}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

function PostForm({
  post,
  kind,
  nextOrder,
  imageShared,
  onClose,
  onSaved,
}: {
  post: DashboardPost | null;
  kind: PostKind;
  nextOrder: number;
  imageShared: (url: string) => boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [details, setDetails] = useState(post?.details ?? "");
  const [project, setProject] = useState(post?.project ?? "");
  const [date, setDate] = useState(post?.post_date ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(post?.image ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Write a title.");
    if (!file && !post?.image) return setError("Choose a photo.");
    setSaving(true);
    setError("");
    let uploaded = "";
    try {
      if (file) uploaded = await uploadPostImage(file);
      const row = {
        title: title.trim(),
        details: details.trim(),
        project: project.trim(),
        post_date: date || null,
        updated_at: new Date().toISOString(),
        // A new photo starts centred; the old crop was for the old photo.
        ...(uploaded ? { image: uploaded, position: null } : {}),
      };
      const { data, error: err } = post
        ? await supabase.from("dashboard_posts").update(row).eq("id", post.id).select("id")
        : await supabase.from("dashboard_posts").insert({ ...row, kind, sort_order: nextOrder }).select("id");
      if (err) throw new Error(err.message);
      if (!data?.length) throw new Error(DENIED);
      if (uploaded && post && !imageShared(post.image)) await removePostImage(post.image);
      await onSaved();
    } catch (err) {
      if (uploaded) void removePostImage(uploaded);
      setError(err instanceof Error ? err.message : "Could not save");
      setSaving(false);
    }
  };

  const input = "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none [color-scheme:dark] focus:border-brand-orange";

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }} role="dialog" aria-modal="true">
      <form onSubmit={save} className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-white/10 p-5 text-white" style={{ background: "#16161a" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">
            {post ? "Edit" : "Add"} {kind === "news" ? "HSE News" : "Good Practice"}
          </h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <label className="block cursor-pointer overflow-hidden rounded-xl border border-dashed border-white/25 text-center text-sm">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-52 w-full object-cover" />
          )}
          <span className="flex items-center justify-center gap-2 py-3 font-semibold text-brand-orange">
            <ImagePlus className="h-4 w-4" /> {preview ? "Change photo" : "Choose photo"}
          </span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
        <label className="block text-sm font-semibold">Title<input dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} className={input} /></label>
        <label className="block text-sm font-semibold">Details<textarea dir="auto" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} className={input} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Project<input dir="auto" value={project} onChange={(e) => setProject(e.target.value)} className={input} /></label>
          <label className="block text-sm font-semibold">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} /></label>
        </div>
        {error && <p className="text-sm font-medium text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
