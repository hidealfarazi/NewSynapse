/**
 * lib/bank/pick.ts — memilih soal untuk sesi latihan/sprint, dengan prioritas (baru / salah / acak).
 */
import type { Attempt, Question } from "@/lib/synapse/types";

export interface QStat {
  tries: number;
  lastCorrect: boolean | null;
  correctCount: number;
}

export function statIndex(attempts: Attempt[]): Map<string, QStat> {
  const map = new Map<string, QStat>();
  for (const a of [...attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const s = map.get(a.qid) ?? { tries: 0, lastCorrect: null, correctCount: 0 };
    s.tries += 1;
    s.lastCorrect = a.correct;
    if (a.correct) s.correctCount += 1;
    map.set(a.qid, s);
  }
  return map;
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type Priority = "baru" | "salah" | "acak";
export type StatusFilter = "semua" | "baru" | "salah";

export function selectQuestions(opts: {
  bank: Question[];
  stats: Map<string, QStat>;
  subjects?: string[]; // kosong = semua
  topic?: string;
  status?: StatusFilter;
  priority?: Priority;
  count: number;
}): Question[] {
  const { bank, stats, subjects, topic, status = "semua", priority = "baru", count } = opts;
  let pool = bank.filter((q) => (!subjects || subjects.length === 0 || subjects.includes(q.subject)) && (!topic || q.topic === topic));
  if (status === "baru") pool = pool.filter((q) => !stats.has(q.id));
  if (status === "salah") pool = pool.filter((q) => stats.get(q.id)?.lastCorrect === false);

  const rank = (q: Question): number => {
    const s = stats.get(q.id);
    if (priority === "acak") return 1;
    if (priority === "salah") return s?.lastCorrect === false ? 0 : !s ? 1 : 2;
    return !s ? 0 : s.lastCorrect === false ? 1 : 2;
  };
  const groups = new Map<number, Question[]>();
  for (const q of pool) groups.set(rank(q), [...(groups.get(rank(q)) ?? []), q]);
  return [...groups.keys()]
    .sort((a, b) => a - b)
    .flatMap((k) => shuffle(groups.get(k) ?? []))
    .slice(0, count);
}
