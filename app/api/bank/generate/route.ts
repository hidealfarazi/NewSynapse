/**
 * POST /api/bank/generate — AI membuat soal baru. Butuh login (Bearer token) dan email di allowlist.
 * Body: { subject: string, topic?: string, count?: 1-10, difficulty?: 0|1|2|3 }
 */
import { authorize } from "@/lib/bank/server/auth";
import { spendCall } from "@/lib/bank/server/quota";
import { BankAiError, generateJson } from "@/lib/bank/server/gemini";
import { generatePrompt } from "@/lib/bank/server/prompts";
import { sanitizeMany } from "@/lib/bank/validate";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  try {
    const body = (await req.json()) as { subject?: string; topic?: string; count?: number; difficulty?: number };
    const subject = String(body.subject ?? "").slice(0, 60);
    if (!subject) return Response.json({ error: "Pilih mapel dulu." }, { status: 400 });
    const count = Math.min(10, Math.max(1, Math.round(Number(body.count) || 5)));
    const topic = String(body.topic ?? "").slice(0, 80).trim() || undefined;
    const difficulty = Math.round(Number(body.difficulty) || 0);

    const q = await spendCall(user);
    if (!q.ok) return Response.json({ error: `Batas pembuatan soal harian (${q.cap}) tercapai. Coba lagi besok.`, code: "budget" }, { status: 429 });

    const p = generatePrompt({ subject, topic, count, difficulty });
    const raw = await generateJson(p.system, p.user, 7000, 0.7);
    const questions = sanitizeMany(raw, { subject, source: "ai", needsReview: true }, count);
    if (questions.length === 0) return Response.json({ error: "AI belum menghasilkan soal yang valid. Coba lagi.", code: "no_valid" }, { status: 502 });
    return Response.json({ questions, used: q.used, cap: q.cap });
  } catch (e) {
    if (e instanceof BankAiError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
    return Response.json({ error: "Terjadi kesalahan." }, { status: 500 });
  }
}
