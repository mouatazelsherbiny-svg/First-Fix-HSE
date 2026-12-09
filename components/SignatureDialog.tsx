"use client";

/**
 * "Add signature": draw your signature once and keep it on your profile.
 * Opened from the name menu in the top bar, or from a signature box's "+"
 * when nothing is saved yet (then `onSaved` puts it straight in that box).
 */

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { cropSignature, useMySignature } from "@/lib/mySignature";

export default function SignatureDialog({ onClose, onSaved }: { onClose: () => void; onSaved?: (signature: string) => void }) {
  const { signature, save } = useMySignature();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ctx = () => {
    const c = canvasRef.current;
    if (!c) return null;
    const ratio = window.devicePixelRatio || 1;
    if (c.width !== c.clientWidth * ratio) {
      c.width = c.clientWidth * ratio;
      c.height = c.clientHeight * ratio;
      const x = c.getContext("2d");
      x?.scale(ratio, ratio);
    }
    const x = c.getContext("2d");
    if (!x) return null;
    x.lineCap = "round";
    x.lineJoin = "round";
    x.lineWidth = 2.5;
    x.strokeStyle = "#101B2D";
    return x;
  };
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * e.currentTarget.clientWidth) / r.width, y: ((e.clientY - r.top) * e.currentTarget.clientHeight) / r.height };
  };
  const clear = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setDrawn(false);
  };

  const onSave = async () => {
    const c = canvasRef.current;
    const img = c && drawn ? cropSignature(c) : null;
    if (!img) return setError("Draw your signature first.");
    setBusy(true);
    setError("");
    try {
      await save(img);
      onSaved?.(img);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };
  const onDelete = async () => {
    setBusy(true);
    try {
      await save(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#17181c] p-5 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{signature ? "My signature" : "Add signature"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {signature && (
          <div className="mb-4">
            <p className="mb-1 text-xs font-semibold text-white/60">Saved signature</p>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={signature} alt="Saved signature" className="max-h-20 max-w-[70%] object-contain" />
              <button type="button" disabled={busy} onClick={onDelete} className="text-xs font-bold text-red-600 hover:underline disabled:opacity-50">
                Delete
              </button>
            </div>
          </div>
        )}

        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold text-white/60">{signature ? "Draw a new one to replace it" : "Draw your signature"}</p>
          {drawn && (
            <button type="button" onClick={clear} className="text-xs font-semibold text-brand-orange hover:underline">
              Clear
            </button>
          )}
        </div>
        <canvas
          ref={canvasRef}
          className="h-44 w-full touch-none rounded-xl border border-white/15 bg-white"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            ctx();
            drawing.current = true;
            last.current = point(e);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const x = ctx();
            const p = point(e);
            if (x && last.current) {
              x.beginPath();
              x.moveTo(last.current.x, last.current.y);
              x.lineTo(p.x, p.y);
              x.stroke();
              setDrawn(true);
            }
            last.current = p;
          }}
          onPointerUp={() => (drawing.current = false)}
          onPointerLeave={() => (drawing.current = false)}
        />
        <p className="mt-2 text-xs text-white/50">Saved to your profile. In any form, press + next to a signature box to sign with it and today&apos;s date.</p>
        {error && <p className="mt-2 text-sm font-semibold text-red-400">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10">
            Cancel
          </button>
          <button type="button" disabled={busy || !drawn} onClick={onSave} className="rounded-xl bg-brand-orange px-5 py-2 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50">
            {busy ? "Saving…" : "Save signature"}
          </button>
        </div>
      </div>
    </div>
  );
}
