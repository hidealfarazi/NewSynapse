/**
 * components/synapse/ScheduleClient.tsx — Jadwal mingguan + tenggat 14 hari + pengaturan pengingat.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { deleteScheduleItem, listAssignments, listSchedule, saveScheduleItem } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { PageHead } from "@/components/PageHead";
import { Skeleton } from "@/components/synapse/Skeleton";
import { subjectLabel, WEEKDAYS, WEEKDAYS_LONG } from "@/lib/synapse/curriculum";
import { addDays, weekdayIndex } from "@/lib/synapse/stats";
import type { Assignment } from "@/lib/types";
import type { ScheduleItem } from "@/lib/synapse/types";

function relative(due: Date, now: Date): { label: string; tone: "" | "amber" | "alert" } {
  const mins = Math.round((due.getTime() - now.getTime()) / 60000);
  if (mins < 0) return { label: "Terlewat", tone: "alert" };
  if (mins < 60) return { label: `${Math.max(1, mins)} menit`, tone: "alert" };
  if (mins < 24 * 60) return { label: `${Math.round(mins / 60)} jam`, tone: mins < 240 ? "amber" : "" };
  return { label: `${Math.round(mins / 1440)} hari`, tone: "" };
}

export function ScheduleClient() {
  const { profile, save } = useProfile();
  const now = useMemo(() => new Date(), []);
  const todayIdx = weekdayIndex(now);
  const monday = addDays(now, -todayIdx);
  const subjectOptions = useMemo(() => [...(profile?.subjects ?? []), "umum"], [profile]);

  const [items, setItems] = useState<ScheduleItem[] | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [day, setDay] = useState(todayIdx);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("umum");
  const [start, setStart] = useState("15:00");
  const [end, setEnd] = useState("16:00");
  const [error, setError] = useState("");
  const [perm, setPerm] = useState<string>("unsupported");

  useEffect(() => {
    let alive = true;
    Promise.all([listSchedule(), listAssignments()])
      .then(([s, a]) => {
        if (!alive) return;
        setItems(s);
        setAssignments(a);
      })
      .catch(() => alive && setItems([]));
    if (typeof Notification !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi dengan sistem eksternal (localStorage/browser)
      setPerm(Notification.permission);
    }
    return () => {
      alive = false;
    };
  }, []);

  const dayItems = useMemo(() => (items ?? []).filter((i) => i.weekday === day).sort((a, b) => a.start.localeCompare(b.start)), [items, day]);
  const upcoming = useMemo(() => {
    const limit = addDays(now, 14).getTime();
    return assignments
      .filter((a) => !a.archivedAt && a.status !== "done" && new Date(a.dueAt).getTime() <= limit)
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  }, [assignments, now]);

  const add = async () => {
    if (!title.trim()) return setError("Beri nama kegiatan.");
    if (end <= start) return setError("Jam selesai harus setelah jam mulai.");
    setError("");
    const item: ScheduleItem = { id: crypto.randomUUID(), weekday: day, start, end, title: title.trim(), subject };
    await saveScheduleItem(item);
    setItems((p) => [...(p ?? []), item]);
    setTitle("");
  };

  const remove = async (id: string) => {
    await deleteScheduleItem(id);
    setItems((p) => (p ?? []).filter((i) => i.id !== id));
  };

  const toggleReminders = async () => {
    if (!profile) return;
    await save({ ...profile, reminders: !profile.reminders });
  };

  const askPermission = async () => {
    if (typeof Notification === "undefined") return;
    setPerm(await Notification.requestPermission());
  };

  return (
    <div className="sy-page">
      <PageHead section="Jadwal" title="Waktu yang sudah punya nama." sub="Kelas, sesi belajar, dan tenggat dalam satu pandangan. Pengingat muncul saat aplikasi terbuka." />

      <section className="sy-section">
        <div className="sy-days" role="group" aria-label="Pilih hari">
          {WEEKDAYS.map((label, i) => (
            <button key={label} type="button" className="sy-day" aria-pressed={day === i} data-today={i === todayIdx} onClick={() => setDay(i)} aria-label={WEEKDAYS_LONG[i]}>
              {label}
              <b>{addDays(monday, i).getDate()}</b>
            </button>
          ))}
        </div>

        <div className="sy-section-head">
          <h2 className="sy-h2">{WEEKDAYS_LONG[day]}</h2>
          <span className="sy-eyebrow">{dayItems.length} kegiatan</span>
        </div>

        {items === null ? (
          <Skeleton height={72} count={3} />
        ) : dayItems.length === 0 ? (
          <p className="sy-empty">Belum ada kegiatan di hari ini. Tambahkan di bawah.</p>
        ) : (
          <div className="sy-list">
            {dayItems.map((i) => (
              <div className="sy-slot" key={i.id}>
                <time>
                  {i.start}
                  <br />
                  {i.end}
                </time>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{i.title}</div>
                  <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>{subjectLabel(i.subject)}</div>
                </div>
                <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={() => remove(i.id)} aria-label={`Hapus ${i.title}`}>
                  Hapus
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="sy-panel" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <span className="sy-eyebrow">Tambah ke {WEEKDAYS_LONG[day]}</span>
          <input className="sy-input" placeholder="mis. Latihan PU / Kelas Matematika" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          <select className="sy-select" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Mapel">
            {subjectOptions.map((id) => (
              <option key={id} value={id}>
                {subjectLabel(id)}
              </option>
            ))}
          </select>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <input className="sy-input" type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Mulai" />
            <input className="sy-input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Selesai" />
          </div>
          {error && <p role="alert" style={{ color: "var(--rn-alert)", fontSize: "0.9375rem" }}>{error}</p>}
          <button type="button" className="sy-btn sy-btn-solid" onClick={add}>
            Tambah
          </button>
        </div>
      </section>

      <section className="sy-section">
        <div className="sy-section-head">
          <h2 className="sy-h2">Tenggat 14 hari</h2>
          <span className="sy-eyebrow">{upcoming.length} tugas</span>
        </div>
        {upcoming.length === 0 ? (
          <p className="sy-empty">Tidak ada tenggat dekat. Aman.</p>
        ) : (
          <div className="sy-list">
            {upcoming.map((a) => {
              const r = relative(new Date(a.dueAt), now);
              return (
                <Link href={`/pr/${a.id}`} className="sy-row" key={a.id}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{a.title}</div>
                    <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>
                      {a.subject} · {new Date(a.dueAt).toLocaleString("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}
                    </div>
                  </div>
                  <span className="sy-mono" style={{ color: r.tone === "alert" ? "var(--rn-alert)" : r.tone === "amber" ? "var(--rn-amber)" : "var(--rn-muted)", whiteSpace: "nowrap" }}>
                    {r.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="sy-section">
        <div className="sy-section-head">
          <h2 className="sy-h2">Pengingat</h2>
        </div>
        <div className="sy-row" style={{ borderBottom: "none", padding: 0 }}>
          <div>
            <div style={{ fontWeight: 600 }}>Tenggat dan kelas</div>
            <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>24 / 3 / 1 jam sebelum tenggat · 10 menit sebelum kelas</div>
          </div>
          <button type="button" role="switch" aria-checked={Boolean(profile?.reminders)} className={`sy-btn sy-btn-sm ${profile?.reminders ? "sy-btn-accent" : "sy-btn-ghost"}`} onClick={toggleReminders}>
            {profile?.reminders ? "Nyala" : "Mati"}
          </button>
        </div>
        {perm !== "unsupported" && (
          <div className="sy-row" style={{ borderBottom: "none", padding: 0 }}>
            <div>
              <div style={{ fontWeight: 600 }}>Notifikasi browser</div>
              <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>{perm === "granted" ? "Diizinkan" : perm === "denied" ? "Diblokir di pengaturan browser" : "Belum diizinkan"}</div>
            </div>
            {perm === "default" && (
              <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={askPermission}>
                Izinkan
              </button>
            )}
          </div>
        )}
        <p className="sy-eyebrow" style={{ lineHeight: 1.6 }}>Pengingat hanya berjalan saat aplikasi terbuka. Notifikasi saat aplikasi tertutup butuh push server dan belum termasuk.</p>
      </section>
    </div>
  );
}
