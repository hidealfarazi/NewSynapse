/**
 * components/synapse/StatsClient.tsx — Streak, minggu ini, peta panas 12 minggu, mapel, hitung mundur ujian.
 */
"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { listAttempts, listSessions } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { PageHead } from "@/components/PageHead";
import { Reveal } from "@/components/synapse/Reveal";
import { Skeleton } from "@/components/synapse/Skeleton";
import { CountUp } from "@/components/synapse/CountUp";
import { subjectLabel } from "@/lib/synapse/curriculum";
import { addDays, computeStreak, currentWeek, daysUntil, dayKey, formatMinutes, minutesByDay, minutesBySubject, STREAK_MIN, weekdayIndex } from "@/lib/synapse/stats";
import type { Attempt, StudySession } from "@/lib/synapse/types";

export function StatsClient() {
  const { profile } = useProfile();
  const [sessions, setSessions] = useState<StudySession[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [armed, setArmed] = useState(false);
  const goal = profile?.dailyMinutes ?? 60;

  useEffect(() => {
    let alive = true;
    const since = dayKey(addDays(new Date(), -120));
    listSessions(since)
      .then((r) => alive && setSessions(r))
      .catch(() => alive && setSessions([]));
    listAttempts(dayKey(addDays(new Date(), -60)))
      .then((r) => alive && setAttempts(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!sessions) return;
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, [sessions]);

  const data = useMemo(() => {
    const list = sessions ?? [];
    const byDay = minutesByDay(list);
    const now = new Date();
    const streak = computeStreak(byDay, now);
    const week = currentWeek(byDay, now);
    const weekTotal = week.reduce((a, d) => a + d.minutes, 0);
    const monday = addDays(now, -weekdayIndex(now) - 11 * 7);
    const heat = Array.from({ length: 84 }, (_, i) => {
      const d = addDays(monday, i);
      const key = dayKey(d);
      return { key, minutes: byDay[key] ?? 0, future: d > now };
    });
    const thirty = list.filter((s) => s.day >= dayKey(addDays(now, -29)));
    const bestDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    return {
      streak,
      week,
      weekTotal,
      heat,
      thirtyTotal: thirty.reduce((a, s) => a + s.minutes, 0),
      subjects: minutesBySubject(thirty).slice(0, 6),
      best: bestDay ? { day: bestDay[0], minutes: bestDay[1] } : null,
      count: list.length,
    };
  }, [sessions]);

  const accuracy = useMemo(() => {
    const m = new Map<string, { t: number; c: number }>();
    for (const a of attempts) {
      const e = m.get(a.subject) ?? { t: 0, c: 0 };
      e.t += 1;
      if (a.correct) e.c += 1;
      m.set(a.subject, e);
    }
    return [...m.entries()].map(([subject, e]) => ({ subject, tries: e.t, acc: Math.round((e.c / e.t) * 100), target: profile?.targetAccuracy?.[subject] ?? 70 })).sort((a, b) => a.acc - b.acc);
  }, [attempts, profile]);
  const solved7 = attempts.filter((a) => a.day >= dayKey(addDays(new Date(), -6))).length;

  const maxBar = Math.max(goal, ...data.week.map((d) => d.minutes), 1);
  const subjectMax = Math.max(...data.subjects.map((s) => s.minutes), 1);
  const exam = profile?.examDate ? daysUntil(profile.examDate) : null;

  return (
    <div className="sy-page">
      <PageHead section="Statistik" title="Konsistensi, bukan intensitas." sub={`Streak dihitung bila kamu belajar minimal ${STREAK_MIN} menit dalam sehari.`} />

      {sessions === null ? (
        <Skeleton height={140} count={3} />
      ) : (
        <>
          <section className="sy-panel sy-panel-glow sy-enter" style={{ ["--i" as string]: 1 } as CSSProperties}>
            <div className="sy-stat-grid">
              <div className="sy-stat">
                <span className="sy-eyebrow">Streak</span>
                <span className="sy-stat-value sy-num" style={{ color: data.streak.current > 0 ? "var(--rn-amber)" : undefined }}>
                  <CountUp value={data.streak.current} />
                  <small className="sy-mono" style={{ fontSize: "0.9rem", marginLeft: "0.4rem", color: "var(--rn-muted)", letterSpacing: "0.08em" }}>HARI</small>
                </span>
                <span className="sy-eyebrow">{data.streak.todayDone ? "Hari ini aman" : data.streak.current > 0 ? "Belajar hari ini untuk lanjut" : "Mulai dari hari ini"}</span>
              </div>
              <div className="sy-stat">
                <span className="sy-eyebrow">Rekor</span>
                <span className="sy-stat-value sy-num"><CountUp value={data.streak.best} /></span>
                <span className="sy-eyebrow">hari beruntun</span>
              </div>
              <div className="sy-stat">
                <span className="sy-eyebrow">Minggu ini</span>
                <span className="sy-stat-value sy-num">{formatMinutes(data.weekTotal)}</span>
              </div>
              <div className="sy-stat">
                <span className="sy-eyebrow">30 hari</span>
                <span className="sy-stat-value sy-num">{formatMinutes(data.thirtyTotal)}</span>
              </div>
            </div>
          </section>

          <Reveal>
            <section className="sy-section">
              <div className="sy-section-head">
                <h2 className="sy-h2">Minggu ini</h2>
                <span className="sy-eyebrow">Target {formatMinutes(goal)} / hari</span>
              </div>
              <div className="sy-bars" role="img" aria-label="Menit belajar per hari minggu ini">
                {data.week.map((d, i) => (
                  <div className="sy-bar" key={d.key} data-today={d.isToday} data-goal={d.minutes >= goal}>
                    <span className="sy-num" style={{ color: "var(--rn-text)" }}>{d.minutes > 0 ? d.minutes : ""}</span>
                    <div className="sy-bar-fill">
                      <i style={{ ["--h" as string]: armed ? Math.max(0.02, d.minutes / maxBar) : 0.02, ["--i" as string]: i } as CSSProperties} />
                    </div>
                    <span>{d.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </Reveal>

          <Reveal>
            <section className="sy-section">
              <div className="sy-section-head">
                <h2 className="sy-h2">Akurasi soal</h2>
                <span className="sy-eyebrow">{solved7} soal / 7 hari · 60 hari terakhir</span>
              </div>
              {accuracy.length === 0 ? (
                <p className="sy-empty">Belum ada soal yang dikerjakan. Mulai dari Bank Soal atau Fokus → Soal.</p>
              ) : (
                <div className="sy-list">
                  {accuracy.map((a) => (
                    <div className="sy-row" key={a.subject} style={{ flexDirection: "column", alignItems: "stretch", gap: "0.7rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ fontWeight: 600 }}>{subjectLabel(a.subject)}</span>
                        <span className="sy-mono sy-num" style={{ color: a.acc >= a.target ? "var(--sy-good)" : "var(--rn-text)" }}>{a.acc}% <small style={{ color: "var(--rn-muted)" }}>/ target {a.target}%</small></span>
                      </div>
                      <div className="sy-progress"><i style={{ ["--p" as string]: armed ? a.acc / 100 : 0, background: a.acc >= a.target ? "var(--sy-good)" : undefined } as CSSProperties} /></div>
                      <span className="sy-eyebrow">{a.tries} percobaan</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </Reveal>

          <Reveal>
            <section className="sy-section">
              <div className="sy-section-head">
                <h2 className="sy-h2">12 minggu</h2>
                <span className="sy-eyebrow">{data.count} sesi tercatat</span>
              </div>
              <div className="sy-heat" role="img" aria-label="Peta panas belajar 12 minggu terakhir">
                {data.heat.map((h) => (
                  <i key={h.key} title={`${h.key}: ${h.minutes} menit`} style={{ ["--o" as string]: h.future ? 0 : h.minutes === 0 ? 0.07 : Math.min(1, 0.25 + (h.minutes / goal) * 0.6) } as CSSProperties} />
                ))}
              </div>
            </section>
          </Reveal>

          <Reveal>
            <section className="sy-section">
              <div className="sy-section-head">
                <h2 className="sy-h2">Per mapel</h2>
                <span className="sy-eyebrow">30 hari terakhir</span>
              </div>
              {data.subjects.length === 0 ? (
                <p className="sy-empty">Belum ada data. Selesaikan satu sesi di tab Fokus.</p>
              ) : (
                <div className="sy-list">
                  {data.subjects.map((s) => (
                    <div className="sy-row" key={s.subject} style={{ flexDirection: "column", alignItems: "stretch", gap: "0.7rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ fontWeight: 600 }}>{subjectLabel(s.subject)}</span>
                        <span className="sy-mono sy-num">{formatMinutes(s.minutes)}</span>
                      </div>
                      <div className="sy-progress"><i style={{ ["--p" as string]: armed ? s.minutes / subjectMax : 0 } as CSSProperties} /></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </Reveal>

          {(exam !== null || data.best) && (
            <Reveal>
              <section className="sy-stat-grid">
                {exam !== null && (
                  <div className="sy-stat">
                    <span className="sy-eyebrow">Menuju ujian</span>
                    <span className="sy-stat-value sy-num">{exam >= 0 ? exam : "—"}</span>
                    <span className="sy-eyebrow">{exam >= 0 ? "hari lagi" : "tanggal sudah lewat"}</span>
                  </div>
                )}
                {data.best && (
                  <div className="sy-stat">
                    <span className="sy-eyebrow">Hari terbaik</span>
                    <span className="sy-stat-value sy-num">{formatMinutes(data.best.minutes)}</span>
                    <span className="sy-eyebrow">{new Date(data.best.day + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span>
                  </div>
                )}
              </section>
            </Reveal>
          )}
        </>
      )}
    </div>
  );
}
