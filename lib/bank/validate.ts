/**
 * lib/bank/validate.ts — membersihkan & memvalidasi soal dari sumber tak tepercaya
 * (JSON impor, keluaran AI). Hanya soal yang lolos yang masuk bank.
 */
import type { Question, QuestionSource } from "@/lib/synapse/types";

type Raw = Record<string, unknown>;
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

function letterToIndex(v: unknown): number | null {
  if (typeof v === "number" && Number.isInteger(v)) return v;
  if (typeof v === "string") {
    const t = v.trim().toUpperCase();
    if (/^[A-F]$/.test(t)) return t.charCodeAt(0) - 65;
    if (/^\d+$/.test(t)) return Number(t);
  }
  return null;
}
function toBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (["benar", "b", "true", "ya", "t"].includes(t)) return true;
    if (["salah", "s", "false", "tidak", "f"].includes(t)) return false;
  }
  return null;
}

export function sanitizeQuestion(input: unknown, d: { subject: string; source: QuestionSource; needsReview?: boolean }): Question | null {
  if (!input || typeof input !== "object") return null;
  const r = input as Raw;
  const stem = str(r.stem ?? r.soal ?? r.question, 2000);
  if (stem.length < 5) return null;
  const kind = str(r.kind ?? r.tipe, 12).toLowerCase() || "pg";
  const options = Array.isArray(r.options ?? r.opsi) ? ((r.options ?? r.opsi) as unknown[]).map((o) => str(o, 400)).filter(Boolean) : [];
  const diff = Number(r.difficulty ?? r.kesulitan);
  const base = {
    id: crypto.randomUUID(),
    subject: str(r.subject, 60) || d.subject,
    topic: str(r.topic ?? r.topik, 80) || "Umum",
    stem,
    passage: str(r.passage ?? r.bacaan, 4000) || undefined,
    explanation: str(r.explanation ?? r.pembahasan, 2500),
    difficulty: (diff === 1 || diff === 2 || diff === 3 ? diff : 2) as 1 | 2 | 3,
    source: d.source,
    createdAt: new Date().toISOString(),
    needsReview: d.needsReview || r.needsReview === true || undefined,
  };
  const ans = r.answer ?? r.jawaban ?? r.kunci;

  if (kind === "pg") {
    const a = letterToIndex(ans);
    if (options.length < 2 || options.length > 6 || a === null || a < 0 || a >= options.length) return null;
    return { ...base, kind: "pg", options, answer: a };
  }
  if (kind === "pgk") {
    const list = Array.isArray(ans) ? ans : typeof ans === "string" ? ans.split(/[,;|\s]+/) : [];
    const idx = list.map(letterToIndex);
    if (options.length < 2 || options.length > 6 || idx.length === 0 || idx.some((i) => i === null || i < 0 || i >= options.length)) return null;
    return { ...base, kind: "pgk", options, answer: [...new Set(idx as number[])].sort() };
  }
  if (kind === "isian") {
    const list = Array.isArray(ans) ? ans.map((x) => str(x, 200)) : typeof ans === "string" ? ans.split("|").map((x) => x.trim()) : typeof ans === "number" ? [String(ans)] : [];
    const clean = list.filter(Boolean);
    if (clean.length === 0) return null;
    return { ...base, kind: "isian", answer: clean };
  }
  if (kind === "bs") {
    const list = Array.isArray(ans) ? ans.map(toBool) : [];
    if (options.length < 2 || list.length !== options.length || list.some((x) => x === null)) return null;
    return { ...base, kind: "bs", options, answer: list as boolean[] };
  }
  return null;
}

export function sanitizeMany(input: unknown, d: { subject: string; source: QuestionSource; needsReview?: boolean }, max = 40): Question[] {
  const arr = Array.isArray(input) ? input : input && typeof input === "object" && Array.isArray((input as Raw).questions) ? ((input as Raw).questions as unknown[]) : [];
  return arr
    .slice(0, max)
    .map((x) => sanitizeQuestion(x, d))
    .filter((q): q is Question => q !== null);
}
