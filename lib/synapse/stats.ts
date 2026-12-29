/**
 * lib/synapse/stats.ts — fungsi murni: kunci hari, streak, ringkasan mingguan, peta panas.
 * Streak: hari dihitung bila total belajar >= STREAK_MIN menit. Hari ini yang belum
 * memenuhi tidak memutus streak (masih ada waktu).
 */
import type { StudySession } from "./types";

export const STREAK_MIN = 10;

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** 0 = Senin ... 6 = Minggu */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function minutesByDay(sessions: StudySession[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) out[s.day] = (out[s.day] ?? 0) + s.minutes;
  return out;
}

export interface StreakInfo {
  current: number;
  best: number;
  todayDone: boolean;
}

export function computeStreak(byDay: Record<string, number>, now = new Date()): StreakInfo {
  const ok = (key: string) => (byDay[key] ?? 0) >= STREAK_MIN;
  const todayKey = dayKey(now);
  const todayDone = ok(todayKey);

  let cursor = todayDone ? now : addDays(now, -1);
  let current = 0;
  while (ok(dayKey(cursor))) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  const days = Object.keys(byDay).filter(ok).sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of days) {
    const d = parseDay(k);
    run = prev && dayKey(addDays(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), todayDone };
}

export interface WeekDay {
  key: string;
  label: string;
  minutes: number;
  isToday: boolean;
}

const LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** Senin sampai Minggu pada minggu berjalan. */
export function currentWeek(byDay: Record<string, number>, now = new Date()): WeekDay[] {
  const monday = addDays(now, -weekdayIndex(now));
  return LABELS.map((label, i) => {
    const d = addDays(monday, i);
    const key = dayKey(d);
    return { key, label, minutes: byDay[key] ?? 0, isToday: key === dayKey(now) };
  });
}

export function lastNDays(byDay: Record<string, number>, n: number, now = new Date()): { key: string; minutes: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const key = dayKey(addDays(now, -(n - 1 - i)));
    return { key, minutes: byDay[key] ?? 0 };
  });
}

export function minutesBySubject(sessions: StudySession[]): { subject: string; minutes: number }[] {
  const map: Record<string, number> = {};
  for (const s of sessions) map[s.subject] = (map[s.subject] ?? 0) + s.minutes;
  return Object.entries(map)
    .map(([subject, minutes]) => ({ subject, minutes }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function formatMinutes(total: number): string {
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h}j` : `${h}j ${m}m`;
}

export function daysUntil(dateKey: string, now = new Date()): number {
  const a = parseDay(dayKey(now));
  const b = parseDay(dateKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
