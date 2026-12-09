"use client";

/**
 * The signed-in user's saved signature (profiles.signature, a PNG data URL).
 * Saved once from the name menu in the top bar ("Add signature"); any
 * signature box can then put it in with its "+" button (SignaturePad).
 * One shared copy for the whole page, loaded on first use.
 */

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";

let cache: { userId: string; signature: string | null } | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load(userId: string) {
  const { data } = await supabase.from("profiles").select("signature").eq("id", userId).maybeSingle();
  cache = { userId, signature: (data?.signature as string | null) ?? null };
  emit();
}

export function useMySignature() {
  const { user } = useAuth();
  const [, setTick] = useState(0);

  useEffect(() => {
    const l = () => setTick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    if (cache?.userId === user.id || loading) return;
    loading = load(user.id).finally(() => (loading = null));
  }, [user]);

  const mine = user && cache?.userId === user.id ? cache : null;

  const save = async (signature: string | null) => {
    if (!user) throw new Error("Not signed in");
    const { error } = await supabase.from("profiles").update({ signature }).eq("id", user.id);
    if (error) throw new Error(error.message);
    cache = { userId: user.id, signature };
    emit();
  };

  return { signature: mine?.signature ?? null, loaded: !!mine, save };
}

/** Crops a drawn signature to its ink, with a small margin. */
export function cropSignature(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { width, height } = canvas;
  const px = ctx.getImageData(0, 0, width, height).data;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (px[(y * width + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const m = 8;
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  x1 = Math.min(width - 1, x1 + m);
  y1 = Math.min(height - 1, y1 + m);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")?.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
