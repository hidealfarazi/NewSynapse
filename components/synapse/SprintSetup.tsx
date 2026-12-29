/**
 * components/synapse/SprintSetup.tsx — Fokus dengan soal.
 * Sprint: N soal dalam X menit (hasil: berapa soal selesai dan benar). Per soal: batas waktu tiap soal.
 * Hasil tercatat sebagai sesi belajar (masuk streak dan statistik) dan sebagai riwayat jawaban.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addSession, listAttempts, listQuestions } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { QuizRunner, type QuizResult, type QuizSetup } from "@/components/synapse/QuizRunner";
import { SEED_QUESTIONS } from "@/lib/bank/seed";
import { selectQuestions, statIndex, type Priority } from "@/lib/bank/pick";
import { subjectLabel, subjectShort } from "@/lib/synapse/curriculum";
import { addDays, dayKey } from "@/lib/synapse/stats";
import type { Attempt, Question } from "@/lib/synapse/types";

const COUNTS = [10, 25, 40];
const MIN_PER_Q = [0.75, 1, 1.5];
const PER_SECONDS = [45, 60, 90, 120];

export function SprintSetup({ onLogged }: { onLogged?: () => void }) {
  const { profile } = useProfile();
  const [userQs, setUserQs] = useState<Question[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mode, setMode] = useState<"sprint" | "persoal">("sprint");
  const [subject, setSubject] = useState<string>("");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(25);
  const [minPerQ, setMinPerQ] = useState(1);
  const [perSec, setPerSec] = useState(60);
  const [priority, setPriority] = useState<Priority>("baru");
  const [setup, setSetup] = useState<QuizSetup | null>(null);
  const [last, setLast] = useState<QuizResult | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([listQuestions(), listAttempts(dayKey(addDays(new Date(), -180)))])
      .then(([q, a]) => {
        if (!alive) return;
        setUserQs(q);
        setAttempts(a);
      })
      .catch(() => alive && setUserQs([]));
    return () => {
      alive = false;
    };
  }, []);

  const bank = useMemo(() => [...SEED_QUESTIONS, ...(userQs ?? [])], [userQs]);
  const stats = useMemo(() => statIndex(attempts), [attempts]);
  const subjects = useMemo(() => {
    const present = new Set(bank.map((q) => q.subject));
    const mine = (profile?.subjects ?? []).filter((s) => present.has(s));
    return mine.length ? mine : [...present];
  }, [bank, profile]);
  const active = subject || profile?.weak?.[0] || subjects[0] || "";
  const topics = useMemo(() => [...new Set(bank.filter((q) => q.subject === active).map((q) => q.topic))], [bank, active]);
  const available = bank.filter((q) => q.subject === active && (!topic || q.topic === topic)).length;
  const actual = Math.min(count, available);
  const totalMin = Math.max(1, Math.round(actual * minPerQ));

  const start = () => {
    const list = selectQuestions({ bank, stats, subjects: [active], topic: topic || undefined, priority, count });
    if (list.length === 0) return;
    setLast(null);
    setSetup({
      title: mode === "sprint" ? `Sprint ${list.length} soal / ${Math.max(1, Math.round(list.length * minPerQ))} menit` : `Per soal ${perSec} detik`,
      questions: list,
      mode,
      totalSeconds: mode === "sprint" ? Math.max(1, Math.round(list.length * minPerQ)) * 60 : undefined,
      perSeconds: mode === "persoal" ? perSec : undefined,
      feedback: "akhir",
    });
  };

  const onFinish = async (r: QuizResult) => {
    const minutes = Math.max(1, Math.round(r.seconds / 60));
    const d = new Date();
    try {
      await addSession({
        id: crypto.randomUUID(),
        day: dayKey(d),
        startedAt: new Date(d.getTime() - r.seconds * 1000).toISOString(),
        minutes,
        subject: active,
        mode: r.mode === "persoal" ? "persoal" : "sprint",
        questions: { done: r.done, correct: r.correct, target: r.total },
      });
      onLogged?.();
    } catch {
      /* sesi tetap tampil, hanya gagal dicatat */
    }
    setLast(r);
  };

  if (userQs === null) return null;

  return (
    <>
      <section className="sy-section sy-enter">
        <div className="sy-seg" role="group" aria-label="Mode" style={{ alignSelf: "flex-start" }}>
          <button type="button" aria-pressed={mode === "sprint"} onClick={() => setMode("sprint")}>Sprint</button>
          <button type="button" aria-pressed={mode === "persoal"} onClick={() => setMode("persoal")}>Per soal</button>
        </div>
        <p className="sy-lead">
          {mode === "sprint"
            ? "Kerjakan sebanyak mungkin dalam waktu yang ditentukan. Pembahasan muncul setelah selesai."
            : "Tiap soal punya batas waktu. Habis waktu, otomatis lanjut ke soal berikutnya."}
        </p>

        <div className="sy-chips">
          {subjects.map((id) => (
            <button key={id} type="button" className="sy-chip" aria-pressed={active === id} onClick={() => { setSubject(id); setTopic(""); }}>
              {subjectShort(id)}
            </button>
          ))}
        </div>
        <div className="sy-chips">
          <button type="button" className="sy-chip" aria-pressed={topic === ""} onClick={() => setTopic("")}>Semua topik</button>
          {topics.map((t) => (
            <button key={t} type="button" className="sy-chip" aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <div className="sy-seg" role="group" aria-label="Jumlah soal">
            {COUNTS.map((n) => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n} soal</button>)}
          </div>
          {mode === "sprint" ? (
            <div className="sy-seg" role="group" aria-label="Waktu per soal">
              {MIN_PER_Q.map((m) => <button key={m} type="button" aria-pressed={minPerQ === m} onClick={() => setMinPerQ(m)}>{String(m).replace(".", ",")} mnt/soal</button>)}
            </div>
          ) : (
            <div className="sy-seg" role="group" aria-label="Detik per soal">
              {PER_SECONDS.map((s) => <button key={s} type="button" aria-pressed={perSec === s} onClick={() => setPerSec(s)}>{s}s</button>)}
            </div>
          )}
        </div>
        <div className="sy-seg" role="group" aria-label="Prioritas soal" style={{ alignSelf: "flex-start" }}>
          {([["baru", "Baru dulu"], ["salah", "Salah dulu"], ["acak", "Acak"]] as const).map(([p, l]) => (
            <button key={p} type="button" aria-pressed={priority === p} onClick={() => setPriority(p)}>{l}</button>
          ))}
        </div>

        <button type="button" className="sy-btn sy-btn-solid" disabled={available === 0} onClick={start}>
          {mode === "sprint" ? `Mulai · ${actual} soal / ${totalMin} menit` : `Mulai · ${actual} soal`}
        </button>
        {actual < count && (
          <p className="sy-eyebrow" style={{ lineHeight: 1.6 }}>
            Bank {subjectLabel(active)} baru punya {available} soal. <Link href={`/soal?tab=tambah&subject=${active}`} style={{ color: "var(--rn-accent)" }}>Tambah soal</Link>
          </p>
        )}
      </section>

      {last && !setup && (
        <section className="sy-panel sy-panel-glow sy-enter">
          <span className="sy-eyebrow">Sesi terakhir</span>
          <p className="sy-h2" style={{ marginTop: "0.6rem" }}>{last.correct} benar dari {last.done} dijawab ({last.total} soal)</p>
        </section>
      )}

      {setup && (
        <QuizRunner
          setup={setup}
          onFinish={onFinish}
          onClose={() => setSetup(null)}
          onRetry={(qs) => {
            setSetup(null);
            window.setTimeout(() => setSetup({ ...setup, title: "Ulangi yang salah", questions: qs, totalSeconds: setup.mode === "sprint" ? Math.max(1, Math.round(qs.length * minPerQ)) * 60 : undefined }), 50);
          }}
        />
      )}
    </>
  );
}
