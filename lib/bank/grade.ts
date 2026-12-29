/**
 * lib/bank/grade.ts — penilaian jawaban (murni, bisa dipakai klien dan server).
 */
import type { Question, UserAnswer } from "@/lib/synapse/types";

export const LETTERS = ["A", "B", "C", "D", "E", "F"];

function normText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
}
function toNumber(s: string): number | null {
  const t = s.trim().replace(/%$/, "").replace(",", ".");
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(t)) return null;
  return Number(t);
}

export function hasAnswer(q: Question, a: UserAnswer): boolean {
  if (a === null || a === undefined) return false;
  if (q.kind === "pg") return typeof a === "number";
  if (q.kind === "pgk") return Array.isArray(a) && (a as number[]).length > 0;
  if (q.kind === "isian") return typeof a === "string" && a.trim().length > 0;
  return Array.isArray(a) && (a as boolean[]).length === q.options.length;
}

export function isCorrect(q: Question, a: UserAnswer): boolean {
  if (!hasAnswer(q, a)) return false;
  if (q.kind === "pg") return a === q.answer;
  if (q.kind === "pgk") {
    const mine = [...(a as number[])].sort();
    const key = [...q.answer].sort();
    return mine.length === key.length && mine.every((v, i) => v === key[i]);
  }
  if (q.kind === "isian") {
    const mine = String(a);
    const nm = toNumber(mine);
    return q.answer.some((k) => {
      const nk = toNumber(k);
      if (nm !== null && nk !== null) return Math.abs(nm - nk) < 1e-6;
      return normText(k) === normText(mine);
    });
  }
  const mine = a as boolean[];
  return q.answer.every((v, i) => v === mine[i]);
}

export function answerText(q: Question): string {
  if (q.kind === "pg") return `${LETTERS[q.answer]}. ${q.options[q.answer]}`;
  if (q.kind === "pgk") return q.answer.map((i) => `${LETTERS[i]}. ${q.options[i]}`).join("; ");
  if (q.kind === "isian") return q.answer.join(" / ");
  return q.answer.map((v, i) => `${i + 1}) ${v ? "Benar" : "Salah"}`).join("  ");
}
