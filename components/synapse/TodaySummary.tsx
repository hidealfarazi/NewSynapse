/**
 * components/synapse/TodaySummary.tsx — Ringkasan Hari Ini (di bawah blok "Berikutnya", BUKAN hero):
 * menit belajar vs target, streak, kartu jatuh tempo, kelas berikutnya / hitung mundur ujian.
 */
"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { listAttempts, listCards, listSchedule, listSessions } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { CountUp } from "@/components/synapse/CountUp";
import { isDue } from "@/lib/synapse/srs";
import { addDays, computeStreak, daysUntil, dayKey, formatMinutes, minutesByDay, weekdayIndex } from "@/lib/synapse/stats";
import type { ScheduleItem } from "@/lib/synapse/types";

interface Snapshot {
  todayMinutes: number;
  streak: number;
  todayDone: boolean;
  due: number;
  solved: number;
  correct: number;
  nextClass?: ScheduleItem;
}

export function TodaySummary() {
  const { profile } = useProfile();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const goal = profile?.dailyMinutes ?? 60;

  useEffect(() => {
    let alive = true;
    const now = new Date();
    Promise.all([listSessions(dayKey(addDays(now, -60))), listCards(), listSchedule(), listAttempts(dayKey(now))])
      .then(([sessions, cards, schedule, attempts]) => {
        if (!alive) return;
        const byDay = minutesByDay(sessions);
        const streak = computeStreak(byDay, now);
        const nowMin = now.getHours() * 60 + now.getMinutes();
        const nextClass = schedule
          .filter((s) => s.weekday === weekdayIndex(now) && Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3)) >= nowMin)
          .sort((a, b) => a.start.localeCompare(b.start))[0];
        setSnap({ todayMinutes: byDay[dayKey(now)] ?? 0, streak: streak.current, todayDone: streak.todayDone, due: cards.filter((c) => isDue(c, now)).length, solved: attempts.length, correct: attempts.filter((a) => a.correct).length, nextClass });
      })
      .catch(() => alive && setSnap({ todayMinutes: 0, streak: 0, todayDone: false, due: 0, solved: 0, correct: 0 }));
    return () => {
      alive = false;
    };
  }, []);

  const exam = profile?.examDate ? daysUntil(profile.examDate) : null;
  const progress = snap ? Math.min(1, snap.todayMinutes / goal) : 0;

  return (
    <section aria-label="Ringkasan belajar hari ini" className="sy-today">
      <Link href="/fokus" className="sy-tile wide">
        <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", flex: 1 }}>
          <span className="sy-eyebrow">Fokus hari ini</span>
          <span className="sy-stat-value sy-num">
            {snap ? formatMinutes(snap.todayMinutes) : "—"}
            <small className="sy-mono" style={{ fontSize: "0.85rem", marginLeft: "0.5rem", color: "var(--rn-muted)" }}>/ {formatMinutes(goal)}</small>
          </span>
          <div className="sy-progress" aria-hidden="true">
            <i style={{ ["--p" as string]: progress } as CSSProperties} />
          </div>
          {snap && snap.solved > 0 && <span className="sy-eyebrow">{snap.solved} soal · {snap.correct} benar</span>}
        </div>
        <span className="sy-btn sy-btn-solid sy-btn-sm">Mulai</span>
      </Link>

      <Link href="/statistik" className="sy-tile">
        <span className="sy-eyebrow">Streak</span>
        <div>
          <span className="sy-stat-value sy-num" style={{ color: snap && snap.streak > 0 ? "var(--rn-amber)" : undefined }}>{snap ? <CountUp value={snap.streak} /> : "—"}</span>
          <div className="sy-eyebrow" style={{ marginTop: "0.5rem" }}>{snap?.todayDone ? "hari ini aman" : "hari beruntun"}</div>
        </div>
      </Link>

      <Link href="/kartu" className="sy-tile">
        <span className="sy-eyebrow">Kartu</span>
        <div>
          <span className="sy-stat-value sy-num">{snap ? <CountUp value={snap.due} /> : "—"}</span>
          <div className="sy-eyebrow" style={{ marginTop: "0.5rem" }}>jatuh tempo</div>
        </div>
      </Link>

      {(snap?.nextClass || exam !== null) && (
        <Link href={snap?.nextClass ? "/jadwal" : "/statistik"} className="sy-tile wide">
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <span className="sy-eyebrow">{snap?.nextClass ? "Berikutnya di jadwal" : "Menuju ujian"}</span>
            <span className="sy-h2">{snap?.nextClass ? snap.nextClass.title : exam !== null && exam >= 0 ? `${exam} hari lagi` : "Tanggal ujian sudah lewat"}</span>
          </div>
          {snap?.nextClass && <span className="sy-mono">{snap.nextClass.start}</span>}
        </Link>
      )}
    </section>
  );
}
