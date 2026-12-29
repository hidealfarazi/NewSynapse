/**
 * components/synapse/QuizRunner.tsx — pengerjaan soal layar penuh, dipakai Bank Soal dan Fokus.
 * Mode: latihan (tanpa batas waktu), sprint (N soal dalam X menit), persoal (batas waktu tiap soal).
 * Umpan balik: "langsung" (periksa tiap soal) atau "akhir" (dibahas setelah selesai).
 */
"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { addAttempts, saveCard } from "@/lib/repo";
import { answerText, hasAnswer, isCorrect, LETTERS } from "@/lib/bank/grade";
import { newCard } from "@/lib/synapse/srs";
import { dayKey } from "@/lib/synapse/stats";
import { burst, haptic } from "@/lib/synapse/fx";
import { subjectLabel } from "@/lib/synapse/curriculum";
import type { Attempt, Question, UserAnswer } from "@/lib/synapse/types";

export interface QuizSetup {
  title: string;
  questions: Question[];
  mode: "latihan" | "sprint" | "persoal";
  totalSeconds?: number;
  perSeconds?: number;
  feedback: "langsung" | "akhir";
}

export interface QuizResult {
  total: number;
  done: number;
  correct: number;
  seconds: number;
  mode: QuizSetup["mode"];
  wrong: Question[];
  unanswered: Question[];
  attempts: Attempt[];
}

interface Props {
  setup: QuizSetup;
  onClose: (result: QuizResult | null) => void;
  onFinish?: (result: QuizResult) => void | Promise<void>;
  onRetry?: (questions: Question[]) => void;
}

const fmt = (sec: number) => `${String(Math.floor(Math.max(0, sec) / 60)).padStart(2, "0")}:${String(Math.max(0, sec) % 60).padStart(2, "0")}`;

export function QuizRunner({ setup, onClose, onFinish, onRetry }: Props) {
  const { questions, mode, feedback } = setup;
  const [phase, setPhase] = useState<"run" | "result">("run");
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, UserAnswer>>({});
  const [bsDraft, setBsDraft] = useState<Record<string, (boolean | null)[]>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => Date.now());
  const [qEnd, setQEnd] = useState(() => Date.now() + (setup.perSeconds ?? 0) * 1000);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [cardMsg, setCardMsg] = useState("");

  const [startAt] = useState(() => Date.now());
  const shownRef = useRef(startAt);
  const spentRef = useRef<Record<string, number>>({});
  const finishedRef = useRef(false);
  const answersRef = useRef(answers);
  const idxRef = useRef(idx);
  const topRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    answersRef.current = answers;
    idxRef.current = idx;
  });

  const q = questions[idx];
  const sprintEnd = mode === "sprint" ? startAt + (setup.totalSeconds ?? 0) * 1000 : 0;

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const commitSpent = useCallback(() => {
    const cur = questions[idxRef.current];
    if (!cur) return;
    const t = Date.now();
    spentRef.current[cur.id] = (spentRef.current[cur.id] ?? 0) + (t - shownRef.current);
    shownRef.current = t;
  }, [questions]);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    commitSpent();
    const attempts: Attempt[] = [];
    const wrong: Question[] = [];
    const unanswered: Question[] = [];
    let correct = 0;
    for (const item of questions) {
      const a = answersRef.current[item.id] ?? null;
      if (!hasAnswer(item, a)) {
        unanswered.push(item);
        continue;
      }
      const ok = isCorrect(item, a);
      if (ok) correct += 1;
      else wrong.push(item);
      const d = new Date();
      attempts.push({ id: crypto.randomUUID(), qid: item.id, subject: item.subject, topic: item.topic, correct: ok, ms: spentRef.current[item.id] ?? 0, at: d.toISOString(), day: dayKey(d), mode });
    }
    const res: QuizResult = {
      total: questions.length,
      done: attempts.length,
      correct,
      seconds: Math.round((Date.now() - startAt) / 1000),
      mode,
      wrong,
      unanswered,
      attempts,
    };
    void addAttempts(attempts).catch(() => undefined);
    setResult(res);
    setPhase("result");
    void onFinish?.(res);
  }, [commitSpent, questions, mode, onFinish, startAt]);

  const go = useCallback(
    (i: number) => {
      commitSpent();
      idxRef.current = i;
      setIdx(i);
      shownRef.current = Date.now();
      if (mode === "persoal") setQEnd(Date.now() + (setup.perSeconds ?? 60) * 1000);
      topRef.current?.scrollTo({ top: 0 });
    },
    [commitSpent, mode, setup.perSeconds],
  );

  const next = useCallback(() => {
    if (idxRef.current >= questions.length - 1) finish();
    else go(idxRef.current + 1);
  }, [finish, go, questions.length]);

  const nextRef = useRef(next);
  const finishRef = useRef(finish);
  useEffect(() => {
    nextRef.current = next;
    finishRef.current = finish;
  });

  useEffect(() => {
    if (phase !== "run") return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (mode === "sprint" && t >= sprintEnd) finishRef.current();
      else if (mode === "persoal" && t >= qEnd) nextRef.current();
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, mode, sprintEnd, qEnd]);

  const setAnswer = (id: string, a: UserAnswer) => setAnswers((p) => ({ ...p, [id]: a }));

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (phase !== "run" || !q) return;
      const k = e.key.toLowerCase();
      const locked = feedback === "langsung" && checked[q.id];
      if (!locked && (q.kind === "pg" || q.kind === "pgk") && /^[a-f]$/.test(k)) {
        const i = k.charCodeAt(0) - 97;
        if (i < q.options.length) {
          if (q.kind === "pg") setAnswer(q.id, i);
          else {
            const cur = (answers[q.id] as number[] | null) ?? [];
            setAnswer(q.id, cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]);
          }
        }
      }
    },
    [phase, q, feedback, checked, answers],
  );
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  useEffect(() => {
    if (phase === "result" && result && result.done >= 3 && result.correct / result.done >= 0.8) burst();
  }, [phase, result]);

  const makeCards = async () => {
    if (!result) return;
    const list = [...result.wrong, ...result.unanswered];
    await Promise.all(
      list.map((item) => saveCard(newCard(item.stem.slice(0, 220), `${answerText(item)}\n\n${item.explanation}`.slice(0, 600), item.subject))),
    );
    setCardMsg(`${list.length} kartu dibuat.`);
  };

  // ------------------------------------------------------------ hasil
  if (phase === "result" && result) {
    const acc = result.done > 0 ? Math.round((result.correct / result.done) * 100) : 0;
    const perMin = result.seconds > 0 ? (result.done / (result.seconds / 60)).toFixed(1).replace(".", ",") : "0";
    const review = [...result.wrong, ...result.unanswered];
    return (
      <div className="sy-quiz" ref={topRef}>
        <div className="sy-quiz-in">
          <span className="sy-eyebrow">Hasil · {setup.title}</span>
          <div className="sy-score sy-enter">
            <span className="sy-stat-value sy-num" style={{ fontSize: "clamp(4rem, 20vw, 8rem)" }}>
              {result.correct}
              <small style={{ fontSize: "0.35em", color: "var(--rn-muted)" }}>/{result.total}</small>
            </span>
            <span className="sy-lead">
              {result.done === 0 ? "Belum ada soal yang dijawab." : acc >= 80 ? "Kuat. Pertahankan ritmenya." : acc >= 60 ? "Cukup baik. Pelajari yang salah agar naik." : "Fondasinya perlu diperkuat. Mulai dari pembahasan di bawah."}
            </span>
          </div>
          <div className="sy-stat-grid">
            <div className="sy-stat"><span className="sy-eyebrow">Akurasi</span><span className="sy-stat-value sy-num">{acc}%</span></div>
            <div className="sy-stat"><span className="sy-eyebrow">Waktu</span><span className="sy-stat-value sy-num">{fmt(result.seconds)}</span></div>
            <div className="sy-stat"><span className="sy-eyebrow">Dijawab</span><span className="sy-stat-value sy-num">{result.done}</span></div>
            <div className="sy-stat"><span className="sy-eyebrow">Soal / menit</span><span className="sy-stat-value sy-num">{perMin}</span></div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button type="button" className="sy-btn sy-btn-solid" onClick={() => onClose(result)}>Selesai</button>
            {onRetry && review.length > 0 && (
              <button type="button" className="sy-btn sy-btn-ghost" onClick={() => onRetry(review)}>Ulangi {review.length} soal</button>
            )}
            {review.length > 0 && !cardMsg && (
              <button type="button" className="sy-btn sy-btn-quiet" onClick={makeCards}>Jadikan kartu</button>
            )}
            {cardMsg && <span className="sy-eyebrow" role="status" style={{ alignSelf: "center" }}>{cardMsg}</span>}
          </div>

          {review.length > 0 && (
            <section className="sy-section">
              <div className="sy-section-head"><h2 className="sy-h2">Pembahasan</h2><span className="sy-eyebrow">{review.length} soal</span></div>
              <div className="sy-list">
                {review.map((item) => (
                  <details key={item.id} className="sy-row sy-detail">
                    <summary>
                      <span style={{ overflowWrap: "anywhere" }}>{item.stem.slice(0, 140)}{item.stem.length > 140 ? "…" : ""}</span>
                      <small className="sy-eyebrow">{result.unanswered.includes(item) ? "kosong" : "salah"}</small>
                    </summary>
                    <div className="sy-explain">
                      {item.passage && <p className="sy-passage">{item.passage}</p>}
                      <p style={{ whiteSpace: "pre-wrap" }}>{item.stem}</p>
                      <p><b>Kunci:</b> {answerText(item)}</p>
                      <p style={{ whiteSpace: "pre-wrap" }}>{item.explanation || "Belum ada pembahasan."}</p>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  if (!q) return null;

  // ------------------------------------------------------------ pengerjaan
  const answer = answers[q.id] ?? null;
  const isChecked = feedback === "langsung" && Boolean(checked[q.id]);
  const showKey = isChecked;
  const answeredCount = questions.filter((item) => hasAnswer(item, answers[item.id] ?? null)).length;
  const sprintLeft = mode === "sprint" ? Math.ceil((sprintEnd - now) / 1000) : 0;
  const perLeft = mode === "persoal" ? Math.max(0, qEnd - now) : 0;
  const lowTime = (mode === "sprint" && sprintLeft <= 60) || (mode === "persoal" && perLeft <= 10000);

  const optState = (i: number): string => {
    const sel = q.kind === "pg" ? answer === i : Array.isArray(answer) && (answer as number[]).includes(i);
    if (!showKey) return sel ? "selected" : "idle";
    const key = q.kind === "pg" ? q.answer === i : q.kind === "pgk" ? q.answer.includes(i) : false;
    if (key) return sel ? "good" : "miss";
    return sel ? "bad" : "idle";
  };

  const bsValues = (): (boolean | null)[] => {
    if (q.kind !== "bs") return [];
    return bsDraft[q.id] ?? (Array.isArray(answer) ? (answer as boolean[]) : q.options.map(() => null));
  };
  const setBs = (i: number, v: boolean) => {
    if (q.kind !== "bs") return;
    const cur = [...bsValues()];
    cur[i] = v;
    setBsDraft((p) => ({ ...p, [q.id]: cur }));
    if (cur.every((x) => x !== null)) setAnswer(q.id, cur as boolean[]);
    else setAnswers((p) => ({ ...p, [q.id]: null }));
  };

  return (
    <div className="sy-quiz" ref={topRef}>
      <div className="sy-quiz-in">
        <header className="sy-quiz-head">
          <div style={{ minWidth: 0 }}>
            <span className="sy-eyebrow">{setup.title}</span>
            <div className="sy-mono sy-num" style={{ marginTop: "0.3rem" }}>
              {idx + 1} / {questions.length} · terjawab {answeredCount}
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
            {mode === "sprint" && <span className={`sy-qtime sy-num ${lowTime ? "low" : ""}`}>{fmt(sprintLeft)}</span>}
            {mode === "persoal" && <span className={`sy-qtime sy-num ${lowTime ? "low" : ""}`}>{Math.ceil(perLeft / 1000)}s</span>}
            <button type="button" className={`sy-btn sy-btn-sm ${confirmEnd ? "sy-btn-accent" : "sy-btn-quiet"}`} onClick={() => (confirmEnd ? finish() : setConfirmEnd(true))} onBlur={() => setConfirmEnd(false)}>
              {confirmEnd ? "Yakin akhiri?" : "Akhiri"}
            </button>
          </div>
        </header>
        <div className="sy-progress" aria-hidden="true">
          <i style={{ ["--p" as string]: mode === "persoal" ? perLeft / ((setup.perSeconds ?? 60) * 1000) : (idx + 1) / questions.length } as CSSProperties} />
        </div>

        <article className="sy-qcard" key={q.id}>
          <div className="sy-eyebrow">
            {subjectLabel(q.subject)} · {q.topic} · {"●".repeat(q.difficulty)}{"○".repeat(3 - q.difficulty)}
            {q.source === "ai" && <b> · AI</b>}
            {q.needsReview && <b> · cek kunci</b>}
          </div>
          {q.passage && <p className="sy-passage">{q.passage}</p>}
          <p className="sy-qstem">{q.stem}</p>
          {q.kind === "pgk" && <span className="sy-eyebrow">Pilih semua yang benar</span>}

          {(q.kind === "pg" || q.kind === "pgk") && (
            <div className="sy-opts" role={q.kind === "pg" ? "radiogroup" : "group"}>
              {q.options.map((o, i) => (
                <button
                  key={i}
                  type="button"
                  className="sy-opt"
                  data-state={optState(i)}
                  disabled={isChecked}
                  aria-pressed={optState(i) === "selected" || optState(i) === "good" || optState(i) === "bad"}
                  onClick={() => {
                    if (q.kind === "pg") setAnswer(q.id, i);
                    else {
                      const cur = (answer as number[] | null) ?? [];
                      setAnswer(q.id, cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]);
                    }
                  }}
                >
                  <b>{LETTERS[i]}</b>
                  <span>{o}</span>
                </button>
              ))}
            </div>
          )}

          {q.kind === "isian" && (
            <div className="sy-label">
              <input
                className="sy-input"
                value={typeof answer === "string" ? answer : ""}
                disabled={isChecked}
                placeholder="Ketik jawabanmu"
                onChange={(e) => setAnswer(q.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (feedback === "langsung" && !isChecked && hasAnswer(q, answer)) setChecked((p) => ({ ...p, [q.id]: true }));
                    else if (feedback === "akhir") next();
                  }
                }}
                data-state={showKey ? (isCorrect(q, answer) ? "good" : "bad") : "idle"}
              />
            </div>
          )}

          {q.kind === "bs" && (
            <div className="sy-opts">
              {q.options.map((o, i) => {
                const v = bsValues()[i];
                const key = q.answer[i];
                return (
                  <div className="sy-bs" key={i}>
                    <span>{o}</span>
                    <div className="sy-seg">
                      {([true, false] as const).map((val) => (
                        <button
                          key={String(val)}
                          type="button"
                          disabled={isChecked}
                          aria-pressed={v === val}
                          data-state={showKey ? (key === val ? "good" : v === val ? "bad" : "idle") : undefined}
                          onClick={() => setBs(i, val)}
                        >
                          {val ? "Benar" : "Salah"}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showKey && (
            <div className="sy-explain sy-enter">
              <p className="sy-eyebrow" style={{ color: isCorrect(q, answer) ? "var(--sy-good)" : "var(--rn-alert)" }}>
                {isCorrect(q, answer) ? "Benar" : "Belum tepat"}
              </p>
              {!isCorrect(q, answer) && <p><b>Kunci:</b> {answerText(q)}</p>}
              <p style={{ whiteSpace: "pre-wrap" }}>{q.explanation || "Belum ada pembahasan."}</p>
            </div>
          )}
        </article>

        <div className="sy-qdots" aria-label="Navigasi soal">
          {questions.map((item, i) => (
            <button
              key={item.id}
              type="button"
              disabled={mode === "persoal"}
              data-on={hasAnswer(item, answers[item.id] ?? null)}
              aria-current={i === idx ? "true" : undefined}
              aria-label={`Soal ${i + 1}`}
              onClick={() => go(i)}
            />
          ))}
        </div>

        <footer className="sy-quiz-foot">
          {mode !== "persoal" && (
            <button type="button" className="sy-btn sy-btn-ghost" disabled={idx === 0} onClick={() => go(idx - 1)}>Sebelumnya</button>
          )}
          {feedback === "langsung" && !isChecked ? (
            <>
              <button type="button" className="sy-btn sy-btn-quiet" onClick={next}>Lewati</button>
              <button type="button" className="sy-btn sy-btn-solid" disabled={!hasAnswer(q, answer)} onClick={() => { setChecked((p) => ({ ...p, [q.id]: true })); haptic(isCorrect(q, answer) ? "good" : "bad"); }}>Periksa</button>
            </>
          ) : (
            <button type="button" className="sy-btn sy-btn-solid" onClick={next}>{idx >= questions.length - 1 ? "Selesai" : "Lanjut"}</button>
          )}
        </footer>
      </div>
    </div>
  );
}
