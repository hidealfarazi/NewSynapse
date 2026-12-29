/**
 * components/synapse/OnboardingClient.tsx — Personalisasi TKA & SNBT (setelah login, sebelum aplikasi).
 * Dibuat spesifik: jenjang + program keahlian, prodi pilihan 1 & 2 per PTN, 2 mapel pilihan TKA,
 * level tiap mapel (1-5), hasil tryout terakhir, target akurasi, kendala, sumber belajar, jam sibuk.
 * Langkah yang tidak relevan dilewati otomatis. Juga dipakai untuk "Ubah target".
 */
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/components/synapse/ProfileProvider";
import {
  BUSY_OPTIONS, customSubjectId, DAILY_PRESETS, FREE_SLOTS, LEVEL_LABEL, OBSTACLES, PTN_OPTIONS, RESOURCES, SMK_PROGRAMS,
  SNBT_SUBJECTS, subjectLabel, TKA_SUBJECTS, WEEKDAYS,
} from "@/lib/synapse/curriculum";
import type { ExamKind, PeakTime, Profile, SchoolKind, Track } from "@/lib/synapse/types";

type StepKey = "exam" | "school" | "campus" | "electives" | "subjects" | "levels" | "targets" | "habits" | "rhythm";
const OPTIONAL: StepKey[] = ["campus", "electives", "levels", "targets", "habits"];
const MAIN_PTN = PTN_OPTIONS.filter((p) => p !== "Lainnya");
const PILIHAN = TKA_SUBJECTS.filter((s) => s.group === "Pilihan" && s.id !== "tka-kej");

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function OnboardingForm() {
  const router = useRouter();
  const { profile, save } = useProfile();
  const editing = Boolean(profile);

  const [step, setStep] = useState(0);
  const [exams, setExams] = useState<ExamKind[]>(profile?.exams ?? []);
  const [school, setSchool] = useState<SchoolKind>(profile?.school ?? "SMK");
  const [smkProgram, setSmkProgram] = useState(profile?.smkProgram ?? "");
  const [track, setTrack] = useState<Track>(profile?.track ?? "saintek");
  const [targets, setTargets] = useState<string[]>(profile?.targets ?? []);
  const [customPtn, setCustomPtn] = useState("");
  const [prodi, setProdi] = useState<Record<string, { p1: string; p2: string }>>(Object.fromEntries((profile?.prodi ?? []).map((p) => [p.ptn, { p1: p.p1, p2: p.p2 }])));
  const [electives, setElectives] = useState<string[]>(profile?.electives ?? []);
  const [customElective, setCustomElective] = useState("");
  const [subjects, setSubjects] = useState<string[]>(profile?.subjects ?? []);
  const [levels, setLevels] = useState<Record<string, number>>(profile?.levels ?? {});
  const [tryDate, setTryDate] = useState(profile?.lastTryout?.date ?? "");
  const [tryTotal, setTryTotal] = useState(profile?.lastTryout?.total ?? "");
  const [tryNote, setTryNote] = useState(profile?.lastTryout?.note ?? "");
  const [targetAcc, setTargetAcc] = useState<Record<string, number>>(profile?.targetAccuracy ?? {});
  const [targetTotal, setTargetTotal] = useState(profile?.targetTotal ?? "");
  const [obstacles, setObstacles] = useState<string[]>(profile?.obstacles ?? []);
  const [resources, setResources] = useState<string[]>(profile?.resources ?? []);
  const [busyList, setBusyList] = useState<string[]>(profile?.busy ?? []);
  const [freeSlots, setFreeSlots] = useState<string[]>(profile?.freeSlots ?? []);
  const [dailyMinutes, setDailyMinutes] = useState(profile?.dailyMinutes ?? 60);
  const [peakTime, setPeakTime] = useState<PeakTime>(profile?.peakTime ?? "malam");
  const [examDate, setExamDate] = useState(profile?.examDate ?? "");
  const [reminders, setReminders] = useState(profile?.reminders ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const steps = useMemo<StepKey[]>(
    () => ["exam", "school", "campus", ...(exams.includes("TKA") ? (["electives"] as StepKey[]) : []), "subjects", "levels", "targets", "habits", "rhythm"],
    [exams],
  );
  const key = steps[Math.min(step, steps.length - 1)];

  const candidates = useMemo(() => {
    const list: { id: string; label: string; group: string }[] = [];
    if (exams.includes("SNBT")) SNBT_SUBJECTS.forEach((s) => list.push({ id: s.id, label: s.label, group: "UTBK-SNBT" }));
    if (exams.includes("TKA")) {
      TKA_SUBJECTS.filter((s) => s.group === "Wajib").forEach((s) => list.push({ id: s.id, label: s.label, group: "TKA wajib" }));
      electives.forEach((id) => list.push({ id, label: subjectLabel(id), group: "TKA pilihan" }));
    }
    return list;
  }, [exams, electives]);

  const chosen = candidates.filter((c) => subjects.includes(c.id));

  const canNext =
    key === "exam" ? exams.length > 0 :
    key === "electives" ? electives.length >= 1 :
    key === "subjects" ? chosen.length > 0 : true;

  const go = (dir: 1 | -1) => {
    const nextIdx = step + dir;
    if (nextIdx >= 0 && steps[nextIdx] === "subjects" && dir === 1 && chosen.length === 0) setSubjects(candidates.map((c) => c.id));
    setStep(nextIdx);
  };

  const addCustomElective = () => {
    const label = customElective.trim().slice(0, 40);
    if (!label || electives.length >= 2) return;
    setElectives((e) => [...e, customSubjectId(label)]);
    setCustomElective("");
  };
  const addCustomPtn = () => {
    const v = customPtn.trim().slice(0, 40);
    if (v && !targets.includes(v)) setTargets((t) => [...t, v]);
    setCustomPtn("");
  };

  const finish = async () => {
    setSaving(true);
    setError("");
    try {
      const ids = chosen.map((c) => c.id);
      const weak = ids.filter((id) => (levels[id] ?? 3) <= 2).sort((a, b) => (levels[a] ?? 3) - (levels[b] ?? 3));
      const prodiList = targets.map((ptn) => ({ ptn, p1: prodi[ptn]?.p1?.trim() ?? "", p2: prodi[ptn]?.p2?.trim() ?? "" })).filter((p) => p.p1 || p.p2);
      const next: Profile = {
        id: "main",
        exams,
        school,
        track,
        targets,
        major: prodiList[0]?.p1 ?? profile?.major ?? "",
        subjects: ids,
        weak,
        dailyMinutes,
        peakTime,
        examDate: examDate || undefined,
        reminders,
        onboardedAt: profile?.onboardedAt ?? new Date().toISOString(),
        levels: Object.fromEntries(ids.filter((id) => levels[id]).map((id) => [id, levels[id]])),
        targetAccuracy: Object.fromEntries(ids.map((id) => [id, targetAcc[id] ?? 70])),
        lastTryout: tryDate || tryTotal || tryNote ? { date: tryDate || undefined, total: tryTotal.trim() || undefined, note: tryNote.trim() || undefined } : undefined,
        targetTotal: targetTotal.trim() || undefined,
        prodi: prodiList,
        smkProgram: school === "SMK" ? smkProgram.trim() || undefined : undefined,
        electives: exams.includes("TKA") ? electives : [],
        obstacles,
        resources,
        busy: busyList,
        freeSlots,
      };
      await save(next);
      router.replace("/");
    } catch {
      setError("Gagal menyimpan. Periksa koneksi lalu coba lagi.");
      setSaving(false);
    }
  };

  const next = () => (step >= steps.length - 1 ? finish() : go(1));
  const chipRow = (list: string[], sel: string[], set: (v: string[]) => void) => (
    <div className="sy-chips">
      {list.map((o) => (
        <button key={o} type="button" className="sy-chip" aria-pressed={sel.includes(o)} onClick={() => set(toggle(sel, o))}>{o}</button>
      ))}
    </div>
  );

  return (
    <main className="sy-onb">
      <div className="sy-onb-bar" aria-hidden="true">{steps.map((_, i) => <i key={i} data-on={i <= step} />)}</div>

      <div className="sy-onb-body">
        <div key={key} className="sy-onb-step">
          <span className="sy-eyebrow">{editing ? "Ubah target" : "Kenalan dulu"} · <b>{String(step + 1).padStart(2, "0")}</b> / {String(steps.length).padStart(2, "0")}</span>

          {key === "exam" && (
            <>
              <h1 className="sy-title">Kamu mau <em>menaklukkan</em> apa?</h1>
              <p className="sy-lead">Pilih satu atau keduanya. Soal, kartu, dan jadwal akan menyesuaikan.</p>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {([["TKA", "TKA", "Tes Kemampuan Akademik: 3 mapel wajib + 2 mapel pilihan."], ["SNBT", "UTBK-SNBT", "Potensi Skolastik, Literasi, dan Penalaran Matematika."]] as const).map(([id, title, desc]) => (
                  <button key={id} type="button" className="sy-choice" aria-pressed={exams.includes(id)} onClick={() => setExams((e) => toggle(e, id))}>
                    <strong>{title}</strong><span>{desc}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {key === "school" && (
            <>
              <h1 className="sy-title">Dari <em>mana</em> kamu belajar?</h1>
              <div className="sy-section">
                <span className="sy-eyebrow">Jenjang</span>
                <div className="sy-chips">{(["SMA", "SMK", "MA"] as const).map((s) => <button key={s} type="button" className="sy-chip" aria-pressed={school === s} onClick={() => setSchool(s)}>{s}</button>)}</div>
              </div>
              {school === "SMK" && (
                <div className="sy-section">
                  <span className="sy-eyebrow">Program keahlian</span>
                  <div className="sy-chips">{SMK_PROGRAMS.map((p) => <button key={p} type="button" className="sy-chip" aria-pressed={smkProgram === p} onClick={() => setSmkProgram(p)}>{p}</button>)}</div>
                  <input className="sy-input" placeholder="atau ketik program keahlianmu" value={SMK_PROGRAMS.includes(smkProgram) ? "" : smkProgram} maxLength={50} onChange={(e) => setSmkProgram(e.target.value)} />
                </div>
              )}
              <div className="sy-section">
                <span className="sy-eyebrow">Rumpun yang kamu tuju</span>
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  {([["saintek", "Saintek", "Teknik, informatika, sains, kesehatan."], ["soshum", "Soshum", "Ekonomi, hukum, sosial, humaniora."], ["campuran", "Belum yakin", "Latihan campuran dulu."]] as const).map(([id, title, desc]) => (
                    <button key={id} type="button" className="sy-choice" aria-pressed={track === id} onClick={() => setTrack(id)}><strong>{title}</strong><span>{desc}</span></button>
                  ))}
                </div>
              </div>
            </>
          )}

          {key === "campus" && (
            <>
              <h1 className="sy-title">Kampus & <em>prodi</em> impian.</h1>
              <p className="sy-lead">Pilih kampus, lalu isi prodi pilihan 1 dan 2 untuk masing-masing. Boleh dilewati.</p>
              <div className="sy-chips">
                {[...MAIN_PTN, ...targets.filter((t) => !MAIN_PTN.includes(t))].map((p) => <button key={p} type="button" className="sy-chip" aria-pressed={targets.includes(p)} onClick={() => setTargets((t) => toggle(t, p))}>{p}</button>)}
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input className="sy-input" placeholder="Kampus lain" value={customPtn} maxLength={40} onChange={(e) => setCustomPtn(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustomPtn()} />
                <button type="button" className="sy-btn sy-btn-quiet" onClick={addCustomPtn} disabled={!customPtn.trim()}>Tambah</button>
              </div>
              {targets.map((ptn) => (
                <div key={ptn} className="sy-panel" style={{ display: "grid", gap: "0.6rem" }}>
                  <span className="sy-eyebrow">{ptn}</span>
                  <input className="sy-input" placeholder="Prodi pilihan 1" value={prodi[ptn]?.p1 ?? ""} maxLength={60} onChange={(e) => setProdi((p) => ({ ...p, [ptn]: { p1: e.target.value, p2: p[ptn]?.p2 ?? "" } }))} />
                  <input className="sy-input" placeholder="Prodi pilihan 2" value={prodi[ptn]?.p2 ?? ""} maxLength={60} onChange={(e) => setProdi((p) => ({ ...p, [ptn]: { p1: p[ptn]?.p1 ?? "", p2: e.target.value } }))} />
                </div>
              ))}
            </>
          )}

          {key === "electives" && (
            <>
              <h1 className="sy-title">Dua mapel <em>pilihan</em> TKA.</h1>
              <p className="sy-lead">Pilih sampai 2. {school === "SMK" ? "Mapel keahlian SMK juga bisa kamu ketik sendiri." : "Mapel lain bisa kamu ketik sendiri."} Cek daftar resmi di tka.kemendikdasmen.go.id.</p>
              <div className="sy-chips">
                {PILIHAN.map((s) => (
                  <button key={s.id} type="button" className="sy-chip" aria-pressed={electives.includes(s.id)} disabled={!electives.includes(s.id) && electives.length >= 2} onClick={() => setElectives((e) => toggle(e, s.id))}>{s.label}</button>
                ))}
                {electives.filter((id) => !PILIHAN.some((s) => s.id === id)).map((id) => (
                  <button key={id} type="button" className="sy-chip" aria-pressed="true" onClick={() => setElectives((e) => e.filter((x) => x !== id))}>{subjectLabel(id)}</button>
                ))}
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input className="sy-input" placeholder="Mapel lain (mis. Informatika, Bahasa Jepang)" value={customElective} maxLength={40} disabled={electives.length >= 2} onChange={(e) => setCustomElective(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustomElective()} />
                <button type="button" className="sy-btn sy-btn-quiet" onClick={addCustomElective} disabled={!customElective.trim() || electives.length >= 2}>Tambah</button>
              </div>
              <span className="sy-eyebrow">{electives.length} / 2 dipilih</span>
            </>
          )}

          {key === "subjects" && (
            <>
              <h1 className="sy-title">Mapel yang mau <em>difokuskan</em>.</h1>
              <p className="sy-lead">Matikan yang tidak ingin kamu latih sekarang.</p>
              {[...new Set(candidates.map((c) => c.group))].map((g) => (
                <div className="sy-section" key={g}>
                  <span className="sy-eyebrow">{g}</span>
                  <div className="sy-chips">
                    {candidates.filter((c) => c.group === g).map((c) => <button key={c.id} type="button" className="sy-chip" aria-pressed={subjects.includes(c.id)} onClick={() => setSubjects((x) => toggle(x, c.id))}>{c.label}</button>)}
                  </div>
                </div>
              ))}
            </>
          )}

          {key === "levels" && (
            <>
              <h1 className="sy-title">Seberapa <em>kuat</em> kamu sekarang?</h1>
              <p className="sy-lead">Jujur saja, 1 = belum paham, 5 = sangat kuat. Mapel dengan nilai 1-2 diprioritaskan.</p>
              <div className="sy-list">
                {chosen.map((c) => (
                  <div className="sy-row" key={c.id} style={{ flexDirection: "column", alignItems: "stretch", gap: "0.7rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ fontWeight: 600 }}>{c.label}</span><span className="sy-eyebrow">{levels[c.id] ? LEVEL_LABEL[levels[c.id]] : "belum dipilih"}</span></div>
                    <div className="sy-level" role="group" aria-label={`Level ${c.label}`}>
                      {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={levels[c.id] === n} onClick={() => setLevels((l) => ({ ...l, [c.id]: n }))}>{n}</button>)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="sy-section">
                <span className="sy-eyebrow">Tryout terakhir (opsional)</span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                  <input className="sy-input" type="date" value={tryDate} onChange={(e) => setTryDate(e.target.value)} aria-label="Tanggal tryout" />
                  <input className="sy-input" placeholder="Skor total" value={tryTotal} maxLength={20} onChange={(e) => setTryTotal(e.target.value)} />
                </div>
                <input className="sy-input" placeholder="Catatan (mis. PK paling jeblok)" value={tryNote} maxLength={120} onChange={(e) => setTryNote(e.target.value)} />
              </div>
            </>
          )}

          {key === "targets" && (
            <>
              <h1 className="sy-title">Targetmu, <em>angka</em>nya berapa?</h1>
              <p className="sy-lead">Target akurasi per mapel dipakai untuk memantau kemajuan di Statistik.</p>
              <div className="sy-list">
                {chosen.map((c) => (
                  <div className="sy-row" key={c.id} style={{ flexDirection: "column", alignItems: "stretch", gap: "0.6rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ fontWeight: 600 }}>{c.label}</span><span className="sy-mono sy-num">{targetAcc[c.id] ?? 70}%</span></div>
                    <input className="sy-slider" type="range" min={40} max={100} step={5} value={targetAcc[c.id] ?? 70} aria-label={`Target akurasi ${c.label}`} onChange={(e) => setTargetAcc((t) => ({ ...t, [c.id]: Number(e.target.value) }))} />
                  </div>
                ))}
              </div>
              <label className="sy-label"><span className="sy-eyebrow">Target skor total (opsional)</span>
                <input className="sy-input" value={targetTotal} maxLength={20} placeholder="mis. 650" onChange={(e) => setTargetTotal(e.target.value)} />
              </label>
            </>
          )}

          {key === "habits" && (
            <>
              <h1 className="sy-title">Apa yang <em>menghambat</em>?</h1>
              <div className="sy-section"><span className="sy-eyebrow">Kendala utama</span>{chipRow(OBSTACLES, obstacles, setObstacles)}</div>
              <div className="sy-section"><span className="sy-eyebrow">Sumber belajar yang kamu pakai</span>{chipRow(RESOURCES, resources, setResources)}</div>
              <div className="sy-section"><span className="sy-eyebrow">Jam yang padat</span>{chipRow(BUSY_OPTIONS, busyList, setBusyList)}</div>
              <div className="sy-section"><span className="sy-eyebrow">Waktu yang biasanya bisa dipakai belajar</span>{chipRow(FREE_SLOTS, freeSlots, setFreeSlots)}</div>
            </>
          )}

          {key === "rhythm" && (
            <>
              <h1 className="sy-title">Ritme <em>belajarmu</em>.</h1>
              <div className="sy-section">
                <span className="sy-eyebrow">Target per hari</span>
                <div className="sy-chips">{DAILY_PRESETS.map((m) => <button key={m} type="button" className="sy-chip" aria-pressed={dailyMinutes === m} onClick={() => setDailyMinutes(m)}>{m >= 60 ? `${m / 60} jam` : `${m} menit`}</button>)}</div>
              </div>
              <div className="sy-section">
                <span className="sy-eyebrow">Paling fokus saat</span>
                <div className="sy-seg" role="group" aria-label="Waktu paling fokus">{(["pagi", "siang", "malam"] as const).map((t) => <button key={t} type="button" aria-pressed={peakTime === t} onClick={() => setPeakTime(t)}>{t}</button>)}</div>
              </div>
              <label className="sy-label"><span className="sy-eyebrow">Tanggal ujian (opsional)</span><input className="sy-input" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} /></label>
              <div className="sy-row" style={{ borderBottom: "none", padding: 0 }}>
                <div><div style={{ fontWeight: 600 }}>Pengingat</div><div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>Tenggat tugas & jadwal ({WEEKDAYS[0]}-{WEEKDAYS[6]})</div></div>
                <button type="button" role="switch" aria-checked={reminders} className={`sy-btn sy-btn-sm ${reminders ? "sy-btn-accent" : "sy-btn-ghost"}`} onClick={() => setReminders((r) => !r)}>{reminders ? "Nyala" : "Mati"}</button>
              </div>
              {error && <p role="alert" style={{ color: "var(--rn-alert)" }}>{error}</p>}
            </>
          )}
        </div>
      </div>

      <div className="sy-onb-foot">
        <button type="button" className="sy-btn sy-btn-ghost" onClick={() => (step === 0 ? (editing ? router.back() : undefined) : go(-1))} disabled={step === 0 && !editing}>
          {step === 0 && editing ? "Batal" : "Kembali"}
        </button>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {OPTIONAL.includes(key) && step < steps.length - 1 && (
            <button type="button" className="sy-btn sy-btn-quiet" onClick={() => go(1)}>Lewati</button>
          )}
          <button type="button" className="sy-btn sy-btn-solid" onClick={next} disabled={!canNext || saving}>
            {step >= steps.length - 1 ? (saving ? "Menyimpan…" : editing ? "Simpan" : "Masuk") : "Lanjut"}
          </button>
        </div>
      </div>
    </main>
  );
}

export function OnboardingClient() {
  const { loaded } = useProfile();
  // Tunggu profil termuat agar mode ubah-target terisi nilai lama.
  if (!loaded) return <main className="sy-onb" aria-busy="true" />;
  return <OnboardingForm />;
}
