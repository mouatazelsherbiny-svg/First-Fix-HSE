"use client";

/**
 * Reports → Monthly, drawn to the approved mock-up: the worker photo with
 * "MONTHLY REPORTS / Your platform for HSE Reports" on the left, the four
 * monthly checklists as cards on the right, and "View My Checklist
 * Submissions" under them.
 */

import Link from "next/link";
import { ChevronRight, ClipboardList, Flame, HardHat, Leaf, Zap, type LucideIcon } from "lucide-react";

const ORANGE = "#ff6a13";

const CARDS: { href: string; label: string; accent: LucideIcon; accentColor: string }[] = [
  { href: "/checklists/safety-health", label: "Health & Safety Checklist", accent: HardHat, accentColor: ORANGE },
  { href: "/checklists/environmental", label: "Environmental Checklist", accent: Leaf, accentColor: "#4ade80" },
  { href: "/checklists/tc-energization", label: "T&C and Energization Checklist", accent: Zap, accentColor: ORANGE },
  { href: "/checklists/fire-assessment", label: "Fire Assessment Checklist", accent: Flame, accentColor: "#ff4d1a" },
];

function CardIcon({ accent: Accent, accentColor }: { accent: LucideIcon; accentColor: string }) {
  return (
    <span className="relative inline-flex h-[72px] w-[72px]">
      <ClipboardList className="h-full w-full text-white" strokeWidth={1.5} />
      <Accent
        className="absolute -bottom-1 -right-3 rounded-md bg-[#161616]"
        style={{ width: 40, height: 40, color: accentColor, filter: `drop-shadow(0 0 6px ${accentColor}99)` }}
        strokeWidth={2.2}
      />
    </span>
  );
}

export default function MonthlyLanding() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-black text-white" style={{ minHeight: 640 }}>
      {/* Worker photo on the left, fading into black. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/m-worker.webp"
        alt=""
        className="pointer-events-none absolute inset-y-0 left-0 h-full w-auto max-w-[40%] select-none object-cover object-left"
        style={{
          maskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
        }}
      />

      <div className="relative grid min-h-[640px] items-center gap-8 px-6 py-10 lg:grid-cols-[1fr_1.15fr] lg:px-10">
        {/* Title */}
        <div className="lg:ps-[44%]">
          <p className="text-[44px] font-black leading-[0.95] tracking-tight xl:text-[56px]">MONTHLY</p>
          <p className="text-[44px] font-black leading-[0.95] tracking-tight xl:text-[56px]" style={{ color: ORANGE }}>
            REPORTS
          </p>
          <span className="mt-5 block h-[6px] w-48 rounded-full" style={{ background: ORANGE }} />
          <div className="mt-8 flex gap-4">
            <span className="w-[6px] rounded-full" style={{ background: ORANGE }} />
            <div>
              <p className="text-[24px] font-bold leading-tight">Your platform for</p>
              <p className="text-[28px] font-extrabold leading-tight" style={{ color: ORANGE }}>
                HSE Reports
              </p>
            </div>
          </div>
        </div>

        {/* Checklists */}
        <div>
          <div className="mb-6 flex items-center justify-center gap-5">
            <span className="h-[3px] w-24 rounded-full" style={{ background: ORANGE }} />
            <h2 className="text-[24px] font-extrabold">Monthly Checklists</h2>
            <span className="h-[3px] w-24 rounded-full" style={{ background: ORANGE }} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {CARDS.map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/15 bg-[#141414] px-6 py-7 text-center transition hover:border-[#ff6a13]/80 hover:shadow-[0_0_22px_rgba(255,106,19,0.3)]"
              >
                <CardIcon accent={c.accent} accentColor={c.accentColor} />
                <span className="text-[19px] font-extrabold leading-tight">{c.label}</span>
                <span className="block h-[6px] w-full overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full w-[83%] rounded-full" style={{ background: `linear-gradient(90deg, #ffb000, ${ORANGE} 60%, #ff3d00)` }} />
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <Link
              href="/my-checklists"
              className="inline-flex items-center gap-3 rounded-full border-2 border-white/25 bg-[#141414] px-8 py-3.5 text-[17px] font-bold transition hover:border-[#ff6a13]/80"
            >
              View My Checklist Submissions
              <ChevronRight className="h-6 w-6" style={{ color: ORANGE }} strokeWidth={3} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
