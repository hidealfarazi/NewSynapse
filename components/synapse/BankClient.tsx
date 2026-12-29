/**
 * components/synapse/BankClient.tsx — Bank Soal (/soal).
 * Tab: Bank (filter + latihan), Tambah (AI buat soal / impor bebas / manual), Salah (jurnal salah).
 * Soal contoh ikut kode (lib/bank/seed.ts); soal buatan pengguna disimpan per akun di Firestore.
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { deleteQuestion, listAttempts, listQuestions, saveQuestions } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { PageHead } from "@/components/PageHead";
import { Skeleton } from "@/components/synapse/Skeleton";
import { QuizRunner, type QuizSetup } from "@/components/synapse/QuizRunner";
import { SEED_QUESTIONS } from "@/lib/bank/seed";
import { parseLocal } from "@/lib/bank/parse";
import { sanitizeQuestion } from "@/lib/bank/validate";
import { callBank } from "@/lib/bank/client";
import { LETTERS } from "@/lib/bank/grade";
import { selectQuestions, statIndex, type StatusFilter } from "@/lib/bank/pick";
import { ALL_SUBJECTS, subjectLabel, subjectShort, topicsFor } from "@/lib/synapse/curriculum";
import { addDays, dayKey } from "@/lib/synapse/stats";
import type { Attempt, Question } from "@/lib/synapse/types";

type Tab = "bank" | "tambah" | "salah";
type AddMode = "ai" | "impor" | "manual";
const PAGE = 25;

function Preview({ drafts, picked, setPicked, onSave, busy }: { drafts: Question[]; picked: Set<string>; setPicked: (s: Set<string>) => void; onSave: () => void; busy: boolean }) {
  return (
    <div className="sy-section sy-enter">
      <div className="sy-section-head">
        <h2 className="sy-h2">Pratinjau</h2>
        <span className="sy-eyebrow">{picked.size} / {drafts.length} dipilih</span>
      </div>
      <p className="sy-eyebrow" style={{ lineHeight: 1.6 }}>Periksa kunci jawaban sebelum menyimpan. Soal buatan AI bisa keliru.</p>
      <div>
        {drafts.map((d) => (
          <label key={d.id} className="sy-check">
            <input
              type="checkbox"
              checked={picked.has(d.id)}
              onChange={(e) => {
                const n = new Set(picked);
                if (e.target.checked) n.add(d.id);
                else n.delete(d.id);
                setPicked(n);
              }}
            />
            <div style={{ minWidth: 0 }}>
              <p style={{ overflowWrap: "anywhere", lineHeight: 1.4 }}>{d.stem.slice(0, 220)}{d.stem.length > 220 ? "…" : ""}</p>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                <span className="sy-badge">{d.kind}</span>
                <span className="sy-badge">{d.topic}</span>
                {d.needsReview && <span className="sy-badge amber">cek kunci</span>}
              </div>
              <details style={{ marginTop: "0.6rem" }} onClick={(e) => e.stopPropagation()}>
                <summary className="sy-eyebrow" style={{ cursor: "pointer" }}>Lihat kunci dan pembahasan</summary>
                <div className="sy-explain" style={{ marginTop: "0.6rem" }}>
                  {"options" in d && d.options.map((o, i) => <p key={i}>{LETTERS[i]}. {o}</p>)}
                  <p><b>Kunci:</b> {JSON.stringify(d.answer)}</p>
                  <p>{d.explanation}</p>
                </div>
              </details>
            </div>
          </label>
        ))}
      </div>
      <button type="button" className="sy-btn sy-btn-solid" disabled={picked.size === 0 || busy} onClick={onSave}>
        {busy ? "Menyimpan…" : `Simpan ${picked.size} soal`}
      </button>
    </div>
  );
}

export function BankClient() {
  const { profile } = useProfile();
  const params = useSearchParams();
  const [userQs, setUserQs] = useState<Question[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [tab, setTab] = useState<Tab>(params.get("tab") === "tambah" ? "tambah" : "bank");
  const [subj, setSubj] = useState<string>("semua");
  const [topic, setTopic] = useState<string>("");
  const [status, setStatus] = useState<StatusFilter>("semua");
  const [count, setCount] = useState(10);
  const [shown, setShown] = useState(PAGE);
  const [setup, setSetup] = useState<QuizSetup | null>(null);

  // Tambah
  const [mode, setMode] = useState<AddMode>("ai");
  const [aiSubject, setAiSubject] = useState(params.get("subject") ?? "pu");
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [aiDiff, setAiDiff] = useState(0);
  const [impText, setImpText] = useState("");
  const [impSubject, setImpSubject] = useState("pu");
  const [drafts, setDrafts] = useState<Question[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  // Manual
  const [mKind, setMKind] = useState<"pg" | "isian">("pg");
  const [mSubject, setMSubject] = useState("pu");
  const [mTopic, setMTopic] = useState("");
  const [mStem, setMStem] = useState("");
  const [mPassage, setMPassage] = useState("");
  const [mOpts, setMOpts] = useState(["", "", "", "", ""]);
  const [mKey, setMKey] = useState(0);
  const [mFill, setMFill] = useState("");
  const [mExp, setMExp] = useState("");
  const [mDiff, setMDiff] = useState<1 | 2 | 3>(2);

  const diagRan = useRef(false);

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
  const profileSubjects = useMemo(() => profile?.subjects ?? [], [profile]);

  const subjectIds = useMemo(() => {
    const present = new Set(bank.map((q) => q.subject));
    return [...new Set([...profileSubjects.filter((s) => present.has(s)), ...present])];
  }, [bank, profileSubjects]);
  const allSubjectOptions = useMemo(() => [...new Set([...profileSubjects, ...ALL_SUBJECTS.map((s) => s.id)])], [profileSubjects]);

  const topics = useMemo(() => (subj === "semua" ? [] : [...new Set(bank.filter((q) => q.subject === subj).map((q) => q.topic))]), [bank, subj]);

  const filtered = useMemo(
    () =>
      bank.filter((q) => {
        if (subj !== "semua" && q.subject !== subj) return false;
        if (topic && q.topic !== topic) return false;
        const s = stats.get(q.id);
        if (status === "baru" && s) return false;
        if (status === "salah" && s?.lastCorrect !== false) return false;
        return true;
      }),
    [bank, subj, topic, status, stats],
  );

  const startPractice = useCallback(
    (list: Question[], title: string) => {
      if (list.length === 0) {
        setMsg("Tidak ada soal yang cocok dengan filter ini.");
        return;
      }
      setMsg("");
      setSetup({ title, questions: list, mode: "latihan", feedback: "langsung" });
    },
    [],
  );

  const start = () => {
    const subjects = subj === "semua" ? (profileSubjects.length ? profileSubjects : []) : [subj];
    const list = selectQuestions({ bank, stats, subjects, topic: topic || undefined, status, priority: "baru", count });
    startPractice(list, subj === "semua" ? "Latihan campur" : `Latihan ${subjectLabel(subj)}`);
  };

  // Diagnostik 10 soal dari "Misi pertama"
  useEffect(() => {
    if (diagRan.current || params.get("mulai") !== "diagnostik" || userQs === null || !profile) return;
    diagRan.current = true;
    const present = profileSubjects.filter((s) => bank.some((q) => q.subject === s));
    const subjects = present.length ? present : [...new Set(bank.map((q) => q.subject))];
    const per = Math.max(1, Math.floor(10 / subjects.length));
    let list: Question[] = [];
    for (const s of subjects) list = list.concat(selectQuestions({ bank, stats, subjects: [s], status: "baru", priority: "baru", count: per }));
    if (list.length < 10) {
      const rest = selectQuestions({ bank: bank.filter((q) => !list.some((x) => x.id === q.id)), stats, subjects, priority: "baru", count: 10 - list.length });
      list = list.concat(rest);
    }
    setSetup({ title: "Diagnostik", questions: list.slice(0, 10), mode: "latihan", feedback: "langsung" });
  }, [params, userQs, profile, profileSubjects, bank, stats]);

  const wrongList = useMemo(() => bank.filter((q) => stats.get(q.id)?.lastCorrect === false), [bank, stats]);
  const weakTopics = useMemo(() => {
    const m = new Map<string, { subject: string; topic: string; t: number; c: number }>();
    for (const a of attempts) {
      const k = `${a.subject}|${a.topic}`;
      const e = m.get(k) ?? { subject: a.subject, topic: a.topic, t: 0, c: 0 };
      e.t += 1;
      if (a.correct) e.c += 1;
      m.set(k, e);
    }
    return [...m.values()].filter((e) => e.t >= 3).map((e) => ({ ...e, acc: Math.round((e.c / e.t) * 100) })).sort((a, b) => a.acc - b.acc).slice(0, 5);
  }, [attempts]);

  const reloadAttempts = async () => {
    try {
      setAttempts(await listAttempts(dayKey(addDays(new Date(), -180))));
    } catch {
      /* abaikan */
    }
  };

  const showDrafts = (list: Question[]) => {
    setDrafts(list);
    setPicked(new Set(list.map((d) => d.id)));
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      showDrafts(await callBank("generate", { subject: aiSubject, topic: aiTopic, count: aiCount, difficulty: aiDiff }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat soal.");
    } finally {
      setBusy(false);
    }
  };

  const processImport = async () => {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const local = parseLocal(impText, impSubject);
      if (local) {
        showDrafts(local);
        setMsg("Format baku terbaca tanpa AI.");
      } else showDrafts(await callBank("normalize", { text: impText, subject: impSubject }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses teks.");
    } finally {
      setBusy(false);
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 300_000) {
      setError("File terlalu besar (maks 300 KB). Pecah menjadi beberapa bagian.");
      return;
    }
    const r = new FileReader();
    r.onload = () => setImpText(String(r.result ?? ""));
    r.readAsText(file);
  };

  const saveDrafts = async () => {
    setBusy(true);
    try {
      const chosen = drafts.filter((d) => picked.has(d.id));
      await saveQuestions(chosen);
      setUserQs((p) => [...(p ?? []), ...chosen]);
      setMsg(`${chosen.length} soal masuk ke bank.`);
      setDrafts([]);
      setPicked(new Set());
      setImpText("");
    } catch {
      setError("Gagal menyimpan. Periksa koneksi.");
    } finally {
      setBusy(false);
    }
  };

  const saveManual = async () => {
    setError("");
    const base = { kind: mKind, subject: mSubject, topic: mTopic || "Umum", stem: mStem, passage: mPassage, explanation: mExp, difficulty: mDiff };
    const raw =
      mKind === "pg"
        ? { ...base, options: mOpts.filter((o) => o.trim()), answer: mKey }
        : { ...base, answer: mFill.split("|").map((x) => x.trim()) };
    const q = sanitizeQuestion(raw, { subject: mSubject, source: "manual" });
    if (!q) {
      setError(mKind === "pg" ? "Lengkapi soal, minimal 2 opsi, dan pilih kunci yang ada opsinya." : "Lengkapi soal dan jawabannya.");
      return;
    }
    await saveQuestions([q]);
    setUserQs((p) => [...(p ?? []), q]);
    setMStem("");
    setMPassage("");
    setMOpts(["", "", "", "", ""]);
    setMFill("");
    setMExp("");
    setMsg("Soal ditambahkan.");
  };

  const remove = async (id: string) => {
    await deleteQuestion(id);
    setUserQs((p) => (p ?? []).filter((q) => q.id !== id));
  };

  const badge = (q: Question) => {
    const s = stats.get(q.id);
    if (!s) return <span className="sy-badge">baru</span>;
    return s.lastCorrect ? <span className="sy-badge good">benar</span> : <span className="sy-badge bad">salah</span>;
  };

  return (
    <div className="sy-page">
      <PageHead section="Bank soal" title="Latihan, tanpa cari-cari." sub={`${bank.length} soal siap dikerjakan. Tambah sendiri lewat AI, impor, atau manual.`} />

      <div className="sy-seg" role="tablist" aria-label="Bagian bank soal" style={{ alignSelf: "flex-start" }}>
        {([["bank", "Bank"], ["tambah", "Tambah"], ["salah", `Salah${wrongList.length ? ` · ${wrongList.length}` : ""}`]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setMsg(""); setError(""); }}>
            {label}
          </button>
        ))}
      </div>

      {userQs === null && <Skeleton height={90} count={4} />}

      {userQs !== null && tab === "bank" && (
        <section className="sy-section sy-enter">
          <div className="sy-chips">
            <button type="button" className="sy-chip" aria-pressed={subj === "semua"} onClick={() => { setSubj("semua"); setTopic(""); setShown(PAGE); }}>Semua<small>{bank.length}</small></button>
            {subjectIds.map((id) => (
              <button key={id} type="button" className="sy-chip" aria-pressed={subj === id} onClick={() => { setSubj(id); setTopic(""); setShown(PAGE); }}>
                {subjectShort(id)}<small>{bank.filter((q) => q.subject === id).length}</small>
              </button>
            ))}
          </div>
          {topics.length > 1 && (
            <div className="sy-chips">
              <button type="button" className="sy-chip" aria-pressed={topic === ""} onClick={() => setTopic("")}>Semua topik</button>
              {topics.map((t) => (
                <button key={t} type="button" className="sy-chip" aria-pressed={topic === t} onClick={() => { setTopic(t); setShown(PAGE); }}>{t}</button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
            <div className="sy-seg" role="group" aria-label="Status">
              {(["semua", "baru", "salah"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={status === s} onClick={() => { setStatus(s); setShown(PAGE); }}>{s}</button>
              ))}
            </div>
            <div className="sy-seg" role="group" aria-label="Jumlah soal">
              {[10, 20, 40].map((n) => (
                <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>
              ))}
            </div>
          </div>
          <button type="button" className="sy-btn sy-btn-solid" onClick={start} disabled={filtered.length === 0}>
            Mulai latihan · {Math.min(count, filtered.length)} soal
          </button>
          {msg && <p className="sy-eyebrow" role="status">{msg}</p>}

          {filtered.length === 0 ? (
            <p className="sy-empty">Tidak ada soal untuk filter ini. Coba ubah filter atau tambah soal.</p>
          ) : (
            <div>
              {filtered.slice(0, shown).map((q) => (
                <div className="sy-qrow" key={q.id}>
                  <div style={{ minWidth: 0 }}>
                    <p>{q.stem.slice(0, 160)}{q.stem.length > 160 ? "…" : ""}</p>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                      <span className="sy-badge">{subjectShort(q.subject)}</span>
                      <span className="sy-badge">{q.topic}</span>
                      {badge(q)}
                      {q.source !== "contoh" && <span className="sy-badge amber">{q.source}</span>}
                      {q.needsReview && <span className="sy-badge amber">cek kunci</span>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={() => startPractice([q], "Satu soal")}>Coba</button>
                    {q.source !== "contoh" && (
                      <button type="button" className="sy-btn sy-btn-ghost sy-btn-sm" onClick={() => remove(q.id)} aria-label="Hapus soal">Hapus</button>
                    )}
                  </div>
                </div>
              ))}
              {filtered.length > shown && (
                <button type="button" className="sy-btn sy-btn-ghost" style={{ marginTop: "1.25rem" }} onClick={() => setShown((n) => n + PAGE)}>
                  Tampilkan lebih banyak ({filtered.length - shown})
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {userQs !== null && tab === "salah" && (
        <section className="sy-section sy-enter">
          {weakTopics.length > 0 && (
            <>
              <div className="sy-section-head"><h2 className="sy-h2">Topik terlemah</h2><span className="sy-eyebrow">min. 3 percobaan</span></div>
              <div className="sy-list">
                {weakTopics.map((t) => (
                  <div className="sy-row" key={`${t.subject}${t.topic}`}>
                    <div><div style={{ fontWeight: 600 }}>{t.topic}</div><div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>{subjectLabel(t.subject)} · {t.t} percobaan</div></div>
                    <span className="sy-mono sy-num" style={{ color: t.acc < 50 ? "var(--rn-alert)" : "var(--rn-amber)" }}>{t.acc}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="sy-section-head"><h2 className="sy-h2">Jurnal salah</h2><span className="sy-eyebrow">{wrongList.length} soal</span></div>
          {wrongList.length === 0 ? (
            <p className="sy-empty">Belum ada soal yang salah. Kerjakan latihan di tab Bank, lalu soal yang salah muncul di sini.</p>
          ) : (
            <>
              <button type="button" className="sy-btn sy-btn-solid" onClick={() => startPractice(selectQuestions({ bank: wrongList, stats, count: 20, priority: "salah" }), "Ulang soal salah")}>
                Latih ulang yang salah
              </button>
              <div>
                {wrongList.map((q) => (
                  <div className="sy-qrow" key={q.id}>
                    <div style={{ minWidth: 0 }}>
                      <p>{q.stem.slice(0, 160)}{q.stem.length > 160 ? "…" : ""}</p>
                      <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.5rem" }}><span className="sy-badge">{subjectShort(q.subject)}</span><span className="sy-badge">{q.topic}</span></div>
                    </div>
                    <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={() => startPractice([q], "Satu soal")}>Coba</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {userQs !== null && tab === "tambah" && (
        <section className="sy-section sy-enter">
          <div className="sy-seg" role="group" aria-label="Cara menambah" style={{ alignSelf: "flex-start" }}>
            {([["ai", "AI buat soal"], ["impor", "Impor"], ["manual", "Manual"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setDrafts([]); setError(""); setMsg(""); }}>{label}</button>
            ))}
          </div>

          {mode === "ai" && (
            <>
              <label className="sy-label"><span className="sy-eyebrow">Mapel</span>
                <select className="sy-select" value={aiSubject} onChange={(e) => setAiSubject(e.target.value)}>
                  {allSubjectOptions.map((id) => <option key={id} value={id}>{subjectLabel(id)}</option>)}
                </select>
              </label>
              <label className="sy-label"><span className="sy-eyebrow">Topik (opsional)</span>
                <input className="sy-input" list="sy-topics" value={aiTopic} maxLength={80} placeholder={topicsFor(aiSubject)[0]} onChange={(e) => setAiTopic(e.target.value)} />
                <datalist id="sy-topics">{topicsFor(aiSubject).map((t) => <option key={t} value={t} />)}</datalist>
              </label>
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <div className="sy-seg" role="group" aria-label="Jumlah">{[5, 10].map((n) => <button key={n} type="button" aria-pressed={aiCount === n} onClick={() => setAiCount(n)}>{n} soal</button>)}</div>
                <div className="sy-seg" role="group" aria-label="Kesulitan">{([[0, "campur"], [1, "mudah"], [2, "sedang"], [3, "sulit"]] as const).map(([n, l]) => <button key={n} type="button" aria-pressed={aiDiff === n} onClick={() => setAiDiff(n)}>{l}</button>)}</div>
              </div>
              <button type="button" className="sy-btn sy-btn-solid" disabled={busy} onClick={generate}>{busy ? "AI sedang menulis…" : "Buat soal"}</button>
            </>
          )}

          {mode === "impor" && (
            <>
              <p className="sy-lead">Tempel soal dalam bentuk apa pun (hasil salin PDF, chat, buku). JSON atau CSV baku dibaca langsung; selainnya dirapikan AI.</p>
              <label className="sy-label"><span className="sy-eyebrow">Mapel bawaan</span>
                <select className="sy-select" value={impSubject} onChange={(e) => setImpSubject(e.target.value)}>
                  {allSubjectOptions.map((id) => <option key={id} value={id}>{subjectLabel(id)}</option>)}
                </select>
              </label>
              <textarea className="sy-textarea" style={{ minHeight: "12rem" }} value={impText} maxLength={15000} placeholder="Tempel teks soal di sini…" onChange={(e) => setImpText(e.target.value)} aria-label="Teks soal" />
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                <button type="button" className="sy-btn sy-btn-solid" disabled={busy || impText.trim().length < 20} onClick={processImport}>{busy ? "Memproses…" : "Proses"}</button>
                <label className="sy-btn sy-btn-quiet" style={{ cursor: "pointer" }}>Pilih file<input type="file" accept=".txt,.csv,.json,.md" hidden onChange={(e) => onFile(e.target.files?.[0])} /></label>
                <span className="sy-eyebrow">{impText.length} / 15000</span>
              </div>
            </>
          )}

          {mode === "manual" && (
            <>
              <div className="sy-seg" role="group" aria-label="Jenis soal" style={{ alignSelf: "flex-start" }}>
                {([["pg", "Pilihan ganda"], ["isian", "Isian"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={mKind === k} onClick={() => setMKind(k)}>{l}</button>)}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <select className="sy-select" value={mSubject} onChange={(e) => setMSubject(e.target.value)} aria-label="Mapel">{allSubjectOptions.map((id) => <option key={id} value={id}>{subjectLabel(id)}</option>)}</select>
                <input className="sy-input" list="sy-mtopics" placeholder="Topik" value={mTopic} maxLength={80} onChange={(e) => setMTopic(e.target.value)} />
                <datalist id="sy-mtopics">{topicsFor(mSubject).map((t) => <option key={t} value={t} />)}</datalist>
              </div>
              <textarea className="sy-textarea" placeholder="Bacaan (opsional)" value={mPassage} onChange={(e) => setMPassage(e.target.value)} />
              <textarea className="sy-textarea" placeholder="Pertanyaan" value={mStem} onChange={(e) => setMStem(e.target.value)} />
              {mKind === "pg" ? (
                <>
                  {mOpts.map((o, i) => (
                    <div key={i} style={{ display: "grid", gridTemplateColumns: "2.5rem 1fr", gap: "0.5rem", alignItems: "center" }}>
                      <button type="button" className="sy-chip" aria-pressed={mKey === i} onClick={() => setMKey(i)} aria-label={`Kunci ${LETTERS[i]}`} style={{ padding: 0, justifyContent: "center" }}>{LETTERS[i]}</button>
                      <input className="sy-input" placeholder={`Opsi ${LETTERS[i]}`} value={o} maxLength={400} onChange={(e) => setMOpts((p) => p.map((x, j) => (j === i ? e.target.value : x)))} />
                    </div>
                  ))}
                  <span className="sy-eyebrow">Ketuk huruf untuk menandai kunci</span>
                </>
              ) : (
                <input className="sy-input" placeholder="Jawaban (beberapa bentuk dipisah |)" value={mFill} onChange={(e) => setMFill(e.target.value)} />
              )}
              <textarea className="sy-textarea" placeholder="Pembahasan" value={mExp} onChange={(e) => setMExp(e.target.value)} />
              <div className="sy-seg" role="group" aria-label="Kesulitan" style={{ alignSelf: "flex-start" }}>{([1, 2, 3] as const).map((n) => <button key={n} type="button" aria-pressed={mDiff === n} onClick={() => setMDiff(n)}>{n === 1 ? "mudah" : n === 2 ? "sedang" : "sulit"}</button>)}</div>
              <button type="button" className="sy-btn sy-btn-solid" onClick={saveManual}>Simpan soal</button>
            </>
          )}

          {error && <p role="alert" style={{ color: "var(--rn-alert)", lineHeight: 1.5 }}>{error}</p>}
          {msg && <p className="sy-eyebrow" role="status">{msg}</p>}
          {busy && drafts.length === 0 && <Skeleton height={80} count={3} />}
          {drafts.length > 0 && <Preview drafts={drafts} picked={picked} setPicked={setPicked} onSave={saveDrafts} busy={busy} />}
        </section>
      )}

      {setup && (
        <QuizRunner
          setup={setup}
          onClose={() => { setSetup(null); void reloadAttempts(); }}
          onRetry={(qs) => { setSetup(null); window.setTimeout(() => setSetup({ title: "Ulangi yang salah", questions: qs, mode: "latihan", feedback: "langsung" }), 50); void reloadAttempts(); }}
        />
      )}
    </div>
  );
}
