/**
 * components/synapse/ReminderEngine.tsx
 * Pengingat saat aplikasi terbuka: tenggat tugas (24 jam / 3 jam / 1 jam sebelum) dan kelas
 * (10 menit sebelum mulai). Tampil sebagai toast, dan notifikasi browser bila izin diberikan.
 * Catatan: tidak mengirim notifikasi saat aplikasi tertutup (itu butuh push server).
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listAssignments, listSchedule } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { dayKey, weekdayIndex } from "@/lib/synapse/stats";
import type { Assignment } from "@/lib/types";
import type { ScheduleItem } from "@/lib/synapse/types";

interface Toast {
  id: string;
  title: string;
  body: string;
  tone: "accent" | "amber" | "alert";
}

const STORE = "syn_reminded";
const THRESHOLDS = [1, 3, 24]; // jam, dari terkecil

function readSent(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, number>;
    const cutoff = Date.now() - 3 * 86400000;
    return Object.fromEntries(Object.entries(raw).filter(([, t]) => t > cutoff));
  } catch {
    return {};
  }
}
function writeSent(sent: Record<string, number>) {
  try {
    localStorage.setItem(STORE, JSON.stringify(sent));
  } catch {
    /* abaikan */
  }
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function ReminderEngine() {
  const { profile } = useProfile();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dataRef = useRef<{ assignments: Assignment[]; schedule: ScheduleItem[]; at: number }>({ assignments: [], schedule: [], at: 0 });
  const enabled = Boolean(profile?.reminders);

  const push = useCallback((t: Toast) => {
    setToasts((prev) => (prev.some((x) => x.id === t.id) ? prev : [...prev, t]));
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== t.id)), 9000);
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(t.title, { body: t.body, tag: t.id });
      }
    } catch {
      /* abaikan */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;

    const tick = async () => {
      const now = new Date();
      if (Date.now() - dataRef.current.at > 5 * 60000) {
        try {
          const [assignments, schedule] = await Promise.all([listAssignments(), listSchedule()]);
          dataRef.current = { assignments, schedule, at: Date.now() };
        } catch {
          return;
        }
      }
      if (!alive) return;
      const sent = readSent();
      const fire = (key: string, t: Omit<Toast, "id">) => {
        if (sent[key]) return;
        sent[key] = Date.now();
        push({ id: key, ...t });
      };

      for (const a of dataRef.current.assignments) {
        if (a.archivedAt || a.status === "done") continue;
        const hoursLeft = (new Date(a.dueAt).getTime() - now.getTime()) / 3600000;
        if (hoursLeft <= 0) continue;
        const crossed = THRESHOLDS.find((h) => hoursLeft <= h);
        if (!crossed) continue;
        const left = hoursLeft < 1 ? `${Math.max(1, Math.round(hoursLeft * 60))} menit` : `${Math.round(hoursLeft)} jam`;
        fire(`due:${a.id}:${crossed}`, {
          title: `Tenggat ${left} lagi`,
          body: `${a.subject}: ${a.title}`,
          tone: crossed === 1 ? "alert" : crossed === 3 ? "amber" : "accent",
        });
      }

      const today = weekdayIndex(now);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      for (const s of dataRef.current.schedule) {
        if (s.weekday !== today) continue;
        const diff = timeToMinutes(s.start) - nowMin;
        if (diff >= 0 && diff <= 10) {
          fire(`cls:${s.id}:${dayKey(now)}`, { title: `${s.title} mulai ${diff === 0 ? "sekarang" : `${diff} menit lagi`}`, body: `${s.start}–${s.end}`, tone: "accent" });
        }
      }
      writeSent(sent);
    };

    const first = window.setTimeout(tick, 2500);
    const timer = window.setInterval(tick, 30000);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [enabled, push]);

  if (toasts.length === 0) return null;
  return (
    <div className="sy-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} type="button" className="sy-toast" onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))} style={{ textAlign: "left" }}>
          <i className={`sy-dot ${t.tone === "accent" ? "" : t.tone}`} />
          <div>
            <strong>{t.title}</strong>
            <span>{t.body}</span>
          </div>
        </button>
      ))}
    </div>
  );
}
