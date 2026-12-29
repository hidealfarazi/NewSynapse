/**
 * lib/synapse/srs.ts — spaced repetition ringan (turunan SM-2).
 * Penilaian: 0 Lagi, 1 Sulit, 2 Bagus, 3 Mudah.
 */
import type { Card } from "./types";
import { addDays, dayKey } from "./stats";

export type Rating = 0 | 1 | 2 | 3;

export const RATING_LABEL: Record<Rating, string> = { 0: "Lagi", 1: "Sulit", 2: "Bagus", 3: "Mudah" };

export function newCard(front: string, back: string, subject: string, now = new Date()): Card {
  return {
    id: crypto.randomUUID(),
    front,
    back,
    subject,
    createdAt: now.toISOString(),
    due: dayKey(now),
    interval: 0,
    ease: 2.5,
    reps: 0,
    lapses: 0,
  };
}

export function schedule(card: Card, rating: Rating, now = new Date()): Card {
  let { interval, ease, reps, lapses } = card;

  if (rating === 0) {
    lapses += 1;
    reps = 0;
    interval = 0; // muncul lagi hari ini
    ease = Math.max(1.3, ease - 0.2);
  } else {
    reps += 1;
    if (reps === 1) interval = rating === 3 ? 3 : 1;
    else if (reps === 2) interval = rating === 1 ? 3 : rating === 3 ? 8 : 6;
    else {
      const factor = rating === 1 ? 1.2 : rating === 3 ? ease * 1.3 : ease;
      interval = Math.max(interval + 1, Math.round(interval * factor));
    }
    if (rating === 1) ease = Math.max(1.3, ease - 0.15);
    if (rating === 3) ease = ease + 0.15;
  }

  return { ...card, interval, ease, reps, lapses, due: dayKey(addDays(now, interval)) };
}

export function previewInterval(card: Card, rating: Rating): string {
  const next = schedule(card, rating);
  if (next.interval === 0) return "<1h";
  return `${next.interval}h`;
}

export function isDue(card: Card, now = new Date()): boolean {
  return card.due <= dayKey(now);
}
