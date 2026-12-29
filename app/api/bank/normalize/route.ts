/**
 * POST /api/bank/normalize — AI merapikan teks soal bebas menjadi format bank.
 * Body: { text: string (<= 15000 karakter), subject: string }
 */
import { authorize } from "@/lib/bank/server/auth";
import { spendCall } from "@/lib/bank/server/quota";
import { BankAiError, generateJson } from "@/lib/bank/server/gemini";
import { normalizePrompt } from "@/lib/bank/server/prompts";
import { sanitizeMany } from "@/lib/bank/validate";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await authorize(req);
  if (user instanceof Response) return user;
  try {
    const body = (await req.json()) as { text?: string; subject?: string };
    const text = String(body.text ?? "").trim().slice(0, 15000);
    const subject = String(body.subject ?? "").slice(0, 60) || "umum";
    if (text.length < 20) return Response.json({ error: "Teks terlalu pendek." }, { status: 400 });

    const q = await spendCall(user);
    if (!q.ok) return Response.json({ error: `Batas pemrosesan harian (${q.cap}) tercapai. Coba lagi besok.`, code: "budget" }, { status: 429 });

    const p = normalizePrompt({ subject, text });
    const raw = await generateJson(p.system, p.user, 9000, 0.2);
    const questions = sanitizeMany(raw, { subject, source: "impor" }, 30);
    if (questions.length === 0) return Response.json({ error: "Tidak ada soal yang bisa dikenali dari teks itu.", code: "no_valid" }, { status: 422 });
    return Response.json({ questions, used: q.used, cap: q.cap });
  } catch (e) {
    if (e instanceof BankAiError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
    return Response.json({ error: "Terjadi kesalahan." }, { status: 500 });
  }
}
