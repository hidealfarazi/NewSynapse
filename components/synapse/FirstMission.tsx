/**
 * components/synapse/FirstMission.tsx — "Misi pertama" di Hari Ini: 4 langkah awal yang jelas.
 * Selesai otomatis dari data akun; hilang setelah semua selesai atau disembunyikan.
 */
"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { listAttempts, listCards, listSchedule, listSessions } from "@/lib/repo";
import { useAuth } from "@/components/AuthProvider";
import { addDays, dayKey } from "@/lib/synapse/stats";

interface Step {
  href: string;
  title: string;
  hint: string;
  done: boolean;
  cta: string;
}

export function FirstMission() {
  const { user } = useAuth();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [hidden, setHidden] = useState(true);
  const hideKey = `syn_mission_hide_${user?.id ?? ""}`;

  useEffect(() => {
    if (!user) return;
    let alive = true;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- baca preferensi dari localStorage
      setHidden(localStorage.getItem(hideKey) === "1");
    } catch {
      /* abaikan */
    }
    const since = dayKey(addDays(new Date(), -90));
    Promise.all([listAttempts(since), listSessions(since), listCards(), listSchedule()])
      .then(([attempts, sessions, cards, schedule]) => {
        if (!alive) return;
        setSteps([
          { href: "/soal?mulai=diagnostik", title: "Kerjakan 10 soal diagnostik", hint: "Supaya Synapse tahu kekuatan dan kelemahanmu.", done: attempts.length >= 10, cta: "Mulai" },
          { href: "/fokus", title: "Selesaikan satu sesi fokus", hint: "Sprint soal atau timer 25 menit. Menitnya masuk streak.", done: sessions.length >= 1, cta: "Fokus" },
          { href: "/kartu", title: "Buat 3 kartu belajar", hint: "Dari soal yang salah atau istilah penting.", done: cards.length >= 3, cta: "Buat" },
          { href: "/jadwal", title: "Isi satu jadwal belajar", hint: "Pengingat muncul sebelum kegiatan dimulai.", done: schedule.length >= 1, cta: "Atur" },
        ]);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user, hideKey]);

  if (!steps || hidden) return null;
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const nextIdx = steps.findIndex((s) => !s.done);

  const hide = () => {
    try {
      localStorage.setItem(hideKey, "1");
    } catch {
      /* abaikan */
    }
    setHidden(true);
  };

  return (
    <section className="sy-panel sy-panel-glow sy-enter" data-tour="mission" aria-label="Misi pertama">
      <div className="sy-section-head" style={{ border: "none", paddingBottom: 0 }}>
        <div>
          <span className="sy-eyebrow">Mulai dari sini</span>
          <h2 className="sy-h2" style={{ marginTop: "0.5rem" }}>Misi pertama · <span className="sy-num">{doneCount}/{steps.length}</span></h2>
        </div>
        <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={hide} aria-label="Sembunyikan misi pertama">Sembunyikan</button>
      </div>
      <div className="sy-progress" style={{ margin: "1.25rem 0 0.5rem" }} aria-hidden="true">
        <i style={{ ["--p" as string]: doneCount / steps.length } as CSSProperties} />
      </div>
      <div className="sy-list">
        {steps.map((s, i) => (
          <div className="sy-row" key={s.href} style={{ opacity: s.done ? 0.5 : 1 }}>
            <div style={{ display: "flex", gap: "0.9rem", alignItems: "center", minWidth: 0 }}>
              <span aria-hidden="true" className="sy-tick" data-done={s.done}>{s.done ? "✓" : i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, textDecoration: s.done ? "line-through" : "none" }}>{s.title}</div>
                {i === nextIdx && <div className="sy-eyebrow" style={{ marginTop: "0.3rem", lineHeight: 1.5 }}>{s.hint}</div>}
              </div>
            </div>
            {i === nextIdx && <Link href={s.href} className="sy-btn sy-btn-solid sy-btn-sm">{s.cta}</Link>}
          </div>
        ))}
      </div>
    </section>
  );
}
