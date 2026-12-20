import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const TYPES = [
  "Barricades and Signs", "Confined Space", "Documentation", "Dropped Object", "Electrical", "Environmental",
  "Excavation / Edge Protection", "Fall Protection", "Falling Object", "Fire Protection", "Good Practice", "Heavy Equipment",
  "Housekeeping", "Lifting Operations", "LOTO", "Mobile equipment personnel Interference MEPI", "Permit to Work", "PPE",
  "Scaffolds", "Tools and Machines", "Training / Qualifications", "Welfare", "Work at Height", "Others",
];
const CLASSES = ["Good Practice", "Unsafe Act", "Unsafe Act&Unsafe Condition", "Unsafe Condition"];
const RISKS = ["Good Practice", "High", "Medium", "Low"];

const PROMPT = `You are a senior HSE (health, safety, environment) inspector on a construction site. Look carefully at the photo and list EVERY safety observation you can see: unsafe acts, unsafe conditions, and also good practices.
Return ONLY a JSON array (no other text). Each item must have:
- "type": one of ${JSON.stringify(TYPES)}
- "classification": one of ${JSON.stringify(CLASSES)}
- "risk": one of ${JSON.stringify(RISKS)} ("Good Practice" only when classification is Good Practice)
- "details": one or two clear English sentences describing exactly what is seen and why it is a hazard (or why it is good)
- "recommendation": one short corrective action (empty string for good practice)
If nothing relevant is visible, return [].`;

/** Admin-only: the caller must be signed in and have role = admin. */
async function isAdmin(token: string): Promise<boolean> {
  try {
    const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
    if (!u.ok) return false;
    const { id } = await u.json();
    if (!id) return false;
    const p = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${id}&select=role`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
    if (!p.ok) return false;
    const rows = await p.json();
    return rows?.[0]?.role === "admin";
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !(await isAdmin(token))) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const geminiKey = process.env.GEMINI_API_KEY;
  const claudeKey = process.env.ANTHROPIC_API_KEY;
  if (!geminiKey && !claudeKey) return NextResponse.json({ error: "No AI key on the server: add GEMINI_API_KEY (free) in Vercel > Settings > Environment Variables, then Redeploy." }, { status: 500 });

  const { image } = (await req.json()) as { image?: string };
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(image ?? "");
  if (!m) return NextResponse.json({ error: "Send a JPEG/PNG image." }, { status: 400 });

  let text = "";
  if (geminiKey) {
    // Free option: Google Gemini (key from aistudio.google.com).
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": geminiKey, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: m[1], data: m[2] } }, { text: PROMPT }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return NextResponse.json({ error: data?.error?.message ?? `AI error ${r.status}` }, { status: 502 });
    text = (data.candidates?.[0]?.content?.parts ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  } else {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": claudeKey!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
        max_tokens: 2000,
        messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } }, { type: "text", text: PROMPT }] }],
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return NextResponse.json({ error: data?.error?.message ?? `AI error ${r.status}` }, { status: 502 });
    text = (data.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  }
  const arr = /\[[\s\S]*\]/.exec(text)?.[0];
  let items: unknown[] = [];
  try {
    items = arr ? JSON.parse(arr) : [];
  } catch {
    return NextResponse.json({ error: "Could not read the AI answer, try again." }, { status: 502 });
  }
  const pick = (v: unknown, list: string[], d: string) => (typeof v === "string" && list.includes(v) ? v : d);
  const observations = (Array.isArray(items) ? items : []).map((o) => {
    const x = o as Record<string, unknown>;
    const classification = pick(x.classification, CLASSES, "Unsafe Condition");
    const gp = classification === "Good Practice";
    return {
      type: pick(x.type, TYPES, gp ? "Good Practice" : "Others"),
      classification,
      risk: gp ? "Good Practice" : pick(x.risk, RISKS.slice(1), "Medium"),
      details: String(x.details ?? "").trim(),
      recommendation: gp ? "" : String(x.recommendation ?? "").trim(),
    };
  }).filter((o) => o.details);
  return NextResponse.json({ observations });
}
