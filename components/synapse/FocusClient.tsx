/**
 * components/synapse/FocusClient.tsx — Timer fokus (Pomodoro) + log menit belajar.
 * Timer berbasis waktu absolut (endAt) sehingga tetap akurat saat tab di latar belakang
 * dan pulih setelah refresh. Sesi fokus yang selesai (atau dihentikan >= 1 menit) tercatat.
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { addSession, listSessions } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { Reveal } from "@/components/synapse/Reveal";
import { subjectLabel, subjectShort } from "@/lib/synapse/curriculum";
import { dayKey, formatMinutes } from "@/lib/synapse/stats";
import { burst, haptic } from "@/lib/synapse/fx";
import type { StudySession } from "@/lib/synapse/types";

type Phase = "fokus" | "istirahat";
const PRESETS = [
  { focus: 25, rest: 5, label: "25 / 5" },
  { focus: 50, rest: 10, label: "50 / 10" },
  { focus: 90, rest: 15, label: "90 / 15" },
] as const;
const LONG_REST = 20;
const KEY = "syn_timer_v1";

interface Saved {
  phase: Phase;
  running: boolean;
  endAt: number | null; // ms epoch saat berjalan
  remaining: number; // ms saat jeda
  total: number; // ms durasi fase ini
  subject: string;
  preset: number;
  cycle: number; // jumlah fokus selesai (untuk istirahat panjang)
}

function freshState(subject: string, preset: number, cycle = 0, phase: Phase = "fokus"): Saved {
  const p = PRESETS[preset];
  const mins = phase === "fokus" ? p.focus : cycle > 0 && cycle % 4 === 0 ? LONG_REST : p.rest;
  const total = mins * 60000;
  return { phase, running: false, endAt: null, remaining: total, total, subject, preset, cycle };
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.28);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.28 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.28 + 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.28);
      o.stop(ctx.currentTime + i * 0.28 + 0.45);
    });
  } catch {
    /* abaikan */
  }
}

function Digit({ n }: { n: number }) {
  return (
    <span className="sy-digit" aria-hidden="true">
      <span style={{ ["--d" as string]: n } as CSSProperties}>
        {Array.from({ length: 10 }, (_, i) => (
          <b key={i}>{i}</b>
        ))}
      </span>
    </span>
  );
}

function Clock({ ms, running }: { ms: number; running: boolean }) {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  const mm = Math.floor(secs / 60);
  const ss = secs % 60;
  const d = [Math.floor(mm / 10) % 10, mm % 10, Math.floor(ss / 10), ss % 10];
  return (
    <div className="sy-clock" role="timer" aria-label={`${mm} menit ${ss} detik`}>
      <Digit n={d[0]} />
      <Digit n={d[1]} />
      <span className="sy-colon" data-run={running} aria-hidden="true">:</span>
      <Digit n={d[2]} />
      <Digit n={d[3]} />
    </div>
  );
}

export function FocusClient() {
  const { profile } = useProfile();
  const subjectOptions = useMemo(() => [...(profile?.subjects ?? []), "umum"], [profile]);
  const suggested = profile?.weak[0] ?? profile?.subjects[0] ?? "umum";

  const [state, setState] = useState<Saved>(() => freshState("umum", 0));
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [immersive, setImmersive] = useState(true);
  const [manualMin, setManualMin] = useState("30");
  const [manualSubject, setManualSubject] = useState("umum");
  const [note, setNote] = useState("");
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const today = dayKey(new Date());

  const reload = useCallback(async () => {
    try {
      setSessions(await listSessions(today));
    } catch {
      /* abaikan */
    }
  }, [today]);

  // Pulihkan timer yang tersimpan
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- pulihkan timer dari localStorage
        if (saved && typeof saved.total === "number") setState(saved);
      }
    } catch {
      /* abaikan */
    }
    setHydrated(true);
    void reload();
  }, [reload]);

  // Subjek awal: mapel terlemah, hanya bila belum ada timer tersimpan
  useEffect(() => {
    if (!hydrated || !profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi dengan sistem eksternal (localStorage/browser)
    setState((s) => (s.subject === "umum" && !s.running && s.remaining === s.total ? { ...s, subject: suggested } : s));
    setManualSubject(suggested);
  }, [hydrated, profile, suggested]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* abaikan */
    }
  }, [state, hydrated]);

  const remaining = state.running && state.endAt ? Math.max(0, state.endAt - now) : state.remaining;

  const logSession = useCallback(
    async (minutes: number, subject: string, mode: StudySession["mode"]) => {
      if (minutes < 1) return;
      const d = new Date();
      await addSession({ id: crypto.randomUUID(), day: dayKey(d), startedAt: d.toISOString(), minutes, subject, mode });
      await reload();
    },
    [reload],
  );

  const complete = useCallback(() => {
    const s = stateRef.current;
    beep();
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(s.phase === "fokus" ? "Sesi fokus selesai" : "Istirahat selesai", {
          body: s.phase === "fokus" ? "Ambil napas dulu." : "Waktunya kembali fokus.",
        });
      }
    } catch {
      /* abaikan */
    }
    if (s.phase === "fokus") {
      burst();
      haptic("good");
      void logSession(Math.round(s.total / 60000), s.subject, "fokus");
      setState(freshState(s.subject, s.preset, s.cycle + 1, "istirahat"));
    } else {
      setState(freshState(s.subject, s.preset, s.cycle, "fokus"));
    }
  }, [logSession]);

  // Detak (tahan di latar belakang karena memakai endAt absolut)
  useEffect(() => {
    if (!state.running) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      const s = stateRef.current;
      if (s.running && s.endAt && t >= s.endAt) complete();
    }, 250);
    return () => window.clearInterval(id);
  }, [state.running, complete]);

  useEffect(() => {
    if (!state.running) return;
    const mm = String(Math.floor(Math.ceil(remaining / 1000) / 60)).padStart(2, "0");
    const ss = String(Math.ceil(remaining / 1000) % 60).padStart(2, "0");
    const prev = document.title;
    document.title = `${mm}:${ss} · ${state.phase === "fokus" ? "Fokus" : "Istirahat"}`;
    return () => {
      document.title = prev;
    };
  }, [state.running, state.phase, remaining]);

  const start = () => {
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    const t = Date.now();
    setNow(t);
    setState((s) => ({ ...s, running: true, endAt: t + s.remaining }));
  };
  const pause = () => setState((s) => (s.running && s.endAt ? { ...s, running: false, remaining: Math.max(0, s.endAt - Date.now()), endAt: null } : s));
  const stop = () => {
    const s = stateRef.current;
    const elapsed = s.total - (s.running && s.endAt ? Math.max(0, s.endAt - Date.now()) : s.remaining);
    if (s.phase === "fokus") void logSession(Math.floor(elapsed / 60000), s.subject, "fokus");
    setState(freshState(s.subject, s.preset, s.cycle, "fokus"));
  };
  const skipRest = () => setState((s) => freshState(s.subject, s.preset, s.cycle, "fokus"));

  // Pintasan: Spasi = mulai / jeda (kecuali saat fokus di tombol atau kolom input)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(t.tagName)) return;
      e.preventDefault();
      if (stateRef.current.running) pause();
      else start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pickPreset = (i: number) => setState((s) => (s.running ? s : freshState(s.subject, i, s.cycle, s.phase)));
  const pickSubject = (subject: string) => setState((s) => ({ ...s, subject }));

  const submitManual = async () => {
    const n = Math.round(Number(manualMin));
    if (!Number.isFinite(n) || n < 1 || n > 600) {
      setNote("Isi 1 sampai 600 menit.");
      return;
    }
    await logSession(n, manualSubject, "bebas");
    setNote(`Tercatat ${n} menit.`);
  };

  const todayMinutes = sessions.reduce((a, s) => a + s.minutes, 0);
  const goal = profile?.dailyMinutes ?? 60;
  const progress = Math.min(1, todayMinutes / goal);
  const ringProgress = state.total > 0 ? 1 - remaining / state.total : 0;
  const C = 2 * Math.PI * 46;
  const showOverlay = state.running && state.phase === "fokus" && immersive;
  const isRest = state.phase === "istirahat";

  const orbit = (
    <div className="sy-orbit" data-run={state.running}>
      <span className="sy-ripple" />
      <span className="sy-ripple" />
      <span className="sy-ripple" />
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="trk" cx="50" cy="50" r="46" />
        <circle className="bar" cx="50" cy="50" r="46" strokeDasharray={C} strokeDashoffset={C * (1 - ringProgress)} />
      </svg>
      <Clock ms={remaining} running={state.running} />
    </div>
  );

  return (
    <>

      <section className="sy-stage sy-enter" style={{ ["--i" as string]: 1 } as CSSProperties}>
        <span className="sy-eyebrow">
          {isRest ? "Istirahat" : "Fokus"} · siklus <b>{state.cycle + (isRest ? 0 : 1)}</b> · {subjectShort(state.subject)}
        </span>
        {orbit}

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
          {!state.running ? (
            <button type="button" className="sy-btn sy-btn-solid" onClick={start}>
              {state.remaining < state.total ? "Lanjutkan" : isRest ? "Mulai istirahat" : "Mulai fokus"}
            </button>
          ) : (
            <button type="button" className="sy-btn sy-btn-ghost" onClick={pause}>
              Jeda
            </button>
          )}
          {isRest ? (
            <button type="button" className="sy-btn sy-btn-quiet" onClick={skipRest}>
              Lewati
            </button>
          ) : (
            (state.running || state.remaining < state.total) && (
              <button type="button" className="sy-btn sy-btn-quiet" onClick={stop}>
                Selesai
              </button>
            )
          )}
        </div>

        {!state.running && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", alignItems: "center", width: "100%" }}>
            <div className="sy-seg" role="group" aria-label="Pola waktu">
              {PRESETS.map((p, i) => (
                <button key={p.label} type="button" aria-pressed={state.preset === i} onClick={() => pickPreset(i)}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="sy-chips" style={{ justifyContent: "center" }}>
              {subjectOptions.map((id) => (
                <button key={id} type="button" className="sy-chip" aria-pressed={state.subject === id} onClick={() => pickSubject(id)}>
                  {subjectLabel(id)}
                  {id === suggested && id !== "umum" && <small>disarankan</small>}
                </button>
              ))}
            </div>
            <label className="sy-eyebrow" style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
              <input type="checkbox" checked={immersive} onChange={(e) => setImmersive(e.target.checked)} /> Mode layar penuh saat fokus
            </label>
          </div>
        )}
      </section>

      <Reveal>
        <section className="sy-section">
          <div className="sy-section-head">
            <h2 className="sy-h2">Hari ini</h2>
            <span className="sy-eyebrow sy-num">
              <b>{formatMinutes(todayMinutes)}</b> / {formatMinutes(goal)}
            </span>
          </div>
          <div className="sy-progress" aria-hidden="true">
            <i style={{ ["--p" as string]: progress } as CSSProperties} />
          </div>
          {sessions.length === 0 ? (
            <p className="sy-empty">Belum ada sesi hari ini. Satu sesi {PRESETS[state.preset].focus} menit sudah cukup untuk memulai.</p>
          ) : (
            <div className="sy-list">
              {[...sessions]
                .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
                .map((s) => (
                  <div className="sy-row" key={s.id}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{subjectLabel(s.subject)}</div>
                      <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>
                        {new Date(s.startedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false })} · {s.mode}{s.questions ? ` · ${s.questions.correct}/${s.questions.done} benar` : ""}
                      </div>
                    </div>
                    <span className="sy-num sy-mono">{s.minutes}m</span>
                  </div>
                ))}
            </div>
          )}
        </section>
      </Reveal>

      <Reveal>
        <section className="sy-section">
          <div className="sy-section-head">
            <h2 className="sy-h2">Catat manual</h2>
            <span className="sy-eyebrow">Belajar tanpa timer</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 6rem", gap: "0.75rem" }}>
            <select className="sy-select" value={manualSubject} onChange={(e) => setManualSubject(e.target.value)} aria-label="Mapel">
              {subjectOptions.map((id) => (
                <option key={id} value={id}>
                  {subjectLabel(id)}
                </option>
              ))}
            </select>
            <input className="sy-input" inputMode="numeric" value={manualMin} onChange={(e) => setManualMin(e.target.value.replace(/\D/g, "").slice(0, 3))} aria-label="Menit" />
          </div>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            <button type="button" className="sy-btn sy-btn-quiet" onClick={submitManual}>
              Catat menit
            </button>
            {note && (
              <span className="sy-eyebrow" role="status">
                {note}
              </span>
            )}
          </div>
        </section>
      </Reveal>

      {showOverlay && (
        <div className="sy-focus-mode" role="dialog" aria-modal="true" aria-label="Mode fokus">
          <span className="sy-eyebrow" style={{ marginBottom: "2rem" }}>
            {subjectLabel(state.subject)}
          </span>
          {orbit}
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "2.5rem" }}>
            <button type="button" className="sy-btn sy-btn-ghost" onClick={pause}>
              Jeda
            </button>
            <button type="button" className="sy-btn sy-btn-quiet" onClick={stop}>
              Selesai
            </button>
          </div>
        </div>
      )}
    </>
  );
}
