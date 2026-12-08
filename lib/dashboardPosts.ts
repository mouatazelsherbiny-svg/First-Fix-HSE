"use client";

/** HSE News and Good Practices on the home page (table dashboard_posts, photos
 *  in the public "dashboard-media" bucket). Managed at /content-editor. */

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { compressImage } from "@/lib/compressImage";
import { useAuth } from "@/context/AuthContext";

export type PostKind = "news" | "good_practice";

export interface DashboardPost {
  id: string;
  kind: PostKind;
  title: string;
  details: string;
  project: string;
  post_date: string | null;
  image: string;
  position: string | null;
  sort_order: number;
}

const BUCKET = "dashboard-media";

export async function fetchPosts(): Promise<DashboardPost[]> {
  const { data, error } = await supabase
    .from("dashboard_posts")
    .select("id,kind,title,details,project,post_date,image,position,sort_order")
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as DashboardPost[];
}

/** null while loading. */
export function useDashboardPosts() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<DashboardPost[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchPosts()
      .then((p) => active && setPosts(p))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [user?.id]);
  return { posts, failed };
}

export async function uploadPostImage(file: File): Promise<string> {
  const blob = await (await fetch(await compressImage(file, 1920, 0.82))).blob();
  const path = `posts/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Best effort: removes an uploaded photo no post uses any more. Pictures that
 *  ship with the app (/brand/…) are left alone. */
export async function removePostImage(url: string) {
  const path = url.split(`/object/public/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}
