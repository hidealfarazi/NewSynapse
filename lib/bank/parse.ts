/**
 * lib/bank/parse.ts — urai impor yang sudah rapi (JSON atau CSV) tanpa AI.
 * Jika bukan JSON/CSV baku, pemanggil memakai /api/bank/normalize.
 *
 * CSV: header boleh berisi subject, topic, kind, stem, a, b, c, d, e, answer, explanation, difficulty.
 * Jawaban isian dipisah "|"; pgk dipisah koma (mis. "A,C").
 */
import type { Question } from "@/lib/synapse/types";
import { sanitizeMany } from "./validate";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === "," || c === ";" || c === "\t") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

export function parseLocal(text: string, subject: string): Question[] | null {
  const t = text.trim();
  if (!t) return null;
  const d = { subject, source: "impor" as const };

  if (t.startsWith("[") || t.startsWith("{")) {
    try {
      const list = sanitizeMany(JSON.parse(t), d);
      return list.length > 0 ? list : null;
    } catch {
      return null;
    }
  }

  const rows = parseCsv(t);
  if (rows.length < 2) return null;
  const head = rows[0].map((h) => h.trim().toLowerCase());
  if (!head.includes("stem") && !head.includes("soal")) return null;
  const col = (r: string[], name: string) => r[head.indexOf(name)]?.trim() ?? "";
  const objs = rows.slice(1).map((r) => {
    const options = ["a", "b", "c", "d", "e"].map((k) => col(r, k)).filter(Boolean);
    const kind = (col(r, "kind") || col(r, "tipe") || "pg").toLowerCase();
    const ans = col(r, "answer") || col(r, "jawaban") || col(r, "kunci");
    return {
      subject: col(r, "subject") || undefined,
      topic: col(r, "topic") || col(r, "topik"),
      kind,
      stem: col(r, "stem") || col(r, "soal"),
      passage: col(r, "passage") || col(r, "bacaan"),
      options,
      answer: kind === "isian" ? ans.split("|").map((x) => x.trim()) : kind === "pgk" ? ans.split(/[,\s]+/) : ans,
      explanation: col(r, "explanation") || col(r, "pembahasan"),
      difficulty: Number(col(r, "difficulty") || col(r, "kesulitan")) || 2,
    };
  });
  const list = sanitizeMany(objs, d);
  return list.length > 0 ? list : null;
}
