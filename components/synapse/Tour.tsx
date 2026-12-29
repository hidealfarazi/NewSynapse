/**
 * components/synapse/Tour.tsx — tur sorot singkat saat pertama kali masuk Hari Ini.
 * Menyorot elemen ber-atribut data-tour. Bisa diulang dari menu Lainnya ("Ulangi tur singkat").
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useProfile } from "@/components/synapse/ProfileProvider";

interface TourStep {
  target: string | null;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  { target: null, title: "Selamat datang di Synapse", body: "Ini halaman Hari Ini: ringkasan belajarmu. Tur singkat ini menunjukkan 4 hal penting, tidak sampai satu menit." },
  { target: "mission", title: "Mulai dari sini", body: "Misi pertama memandumu langkah demi langkah, dimulai dari 10 soal diagnostik." },
  { target: "nav-soal", title: "Bank Soal", body: "Latihan per subtes dengan pembahasan. Tambah soal lewat AI, impor teks apa saja, atau ketik sendiri." },
  { target: "nav-fokus", title: "Fokus", body: "Sprint soal bertimer (mis. 25 soal dalam 25 menit) atau timer Pomodoro. Menitnya masuk streak." },
  { target: "nav-more", title: "Lainnya", body: "Jadwal, Kartu, Statistik, dan pengaturan target ada di sini. Tekan g lalu huruf untuk berpindah cepat di desktop." },
];

function findVisible(target: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const n of nodes) {
    const r = n.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return n;
  }
  return null;
}

export function Tour() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const key = `syn_tour_v1_${user?.id ?? ""}`;

  const close = useCallback(() => {
    setActive(false);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* abaikan */
    }
  }, [key]);

  // Mulai otomatis (pertama kali) atau lewat event
  useEffect(() => {
    if (!user || !profile) return;
    const begin = () => {
      setIdx(0);
      setActive(true);
    };
    let t = 0;
    try {
      if (pathname === "/" && localStorage.getItem(key) !== "1") t = window.setTimeout(begin, 1400);
    } catch {
      /* abaikan */
    }
    window.addEventListener("syn_tour_start", begin);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("syn_tour_start", begin);
    };
  }, [user, profile, pathname, key]);

  const measure = useCallback(() => {
    const step = STEPS[idx];
    if (!step?.target) {
      setRect(null);
      return true;
    }
    const el = findVisible(step.target);
    if (!el) return false;
    setRect(el.getBoundingClientRect());
    return true;
  }, [idx]);

  useEffect(() => {
    if (!active || pathname !== "/") return;
    const step = STEPS[idx];
    if (step?.target) {
      const el = findVisible(step.target);
      if (!el) {
        // elemen tidak ada (mis. misi sudah selesai): lewati langkah ini
        // eslint-disable-next-line react-hooks/set-state-in-effect -- lewati langkah yang targetnya tidak ada
        if (idx < STEPS.length - 1) setIdx((i) => i + 1);
        else close();
        return;
      }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    const t = window.setTimeout(measure, 380);
    const on = () => measure();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on);
    };
  }, [active, idx, pathname, measure, close]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, close]);

  if (!active || pathname !== "/") return null;
  const step = STEPS[idx];
  const last = idx === STEPS.length - 1;
  const pad = 8;

  // posisi tooltip
  const vw = typeof window !== "undefined" ? window.innerWidth : 360;
  const vh = typeof window !== "undefined" ? window.innerHeight : 640;
  const tipW = Math.min(vw * 0.9, 336);
  let tipStyle: React.CSSProperties = { left: (vw - tipW) / 2, top: vh / 2 - 120 };
  if (rect) {
    const below = rect.bottom + 16 + 190 < vh;
    tipStyle = {
      left: Math.min(Math.max(12, rect.left + rect.width / 2 - tipW / 2), vw - tipW - 12),
      ...(below ? { top: rect.bottom + pad + 12 } : { bottom: vh - rect.top + pad + 12 }),
    };
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Tur singkat">
      {rect ? (
        <div className="sy-tour-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      ) : (
        <div className="sy-tour-shade" />
      )}
      <div className="sy-tour-tip" style={tipStyle} key={idx}>
        <span className="sy-eyebrow">{idx + 1} / {STEPS.length}</span>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
          <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={close}>Lewati</button>
          <button type="button" className="sy-btn sy-btn-solid sy-btn-sm" onClick={() => (last ? close() : setIdx((i) => i + 1))}>{last ? "Mulai" : "Lanjut"}</button>
        </div>
      </div>
    </div>
  );
}
