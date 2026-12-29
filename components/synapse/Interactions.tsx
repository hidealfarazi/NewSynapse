/**
 * components/synapse/Interactions.tsx — lapisan interaksi global (tanpa dependensi).
 * Terinspirasi pola ReactBits (SpotlightCard, ClickSpark, Magnet, TiltedCard/GlareHover):
 *  - spotlight kursor di kartu/panel, ripple tombol          (desktop + HP)
 *  - percikan saat ketuk/klik kontrol, getaran ringan         (HP: tap; desktop: klik)
 *  - magnet pada tombol utama, tilt + kilau pada [data-tilt]   (desktop, mouse)
 *  - bar progres scroll, pintasan keyboard g + huruf
 * Semua animasi hanya transform/opacity dan mati bila reduced-motion atau saklar efek dimatikan.
 */
"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fxOn, haptic } from "@/lib/synapse/fx";

const SPOT = ".sy-tile, .sy-panel, .sy-choice";
const RIPPLE = ".sy-btn, .sy-chip";
const SPARK = ".sy-chip, .sy-opt, .sy-choice, .sy-rate button, .sy-day, .sy-level button, .sy-tile";
const HAPTIC = ".sy-btn, .sy-chip, .sy-opt, .sy-choice, .sy-rate button, .sy-day, .sy-dock-item, .sy-rail-item, .sy-seg button, .sy-level button";
const MAGNET = ".sy-rail-item, .sy-dock-item"; // magnet hanya untuk item navigasi
const ROUTES: Record<string, string> = { h: "/", p: "/pr", s: "/statistik", f: "/fokus", b: "/belajar", k: "/kartu", j: "/jadwal", o: "/soal" };

function layer(): HTMLElement {
  let el = document.querySelector<HTMLElement>(".sy-spark-layer");
  if (!el) {
    el = document.createElement("div");
    el.className = "sy-spark-layer";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  return el;
}

function sparks(x: number, y: number, count: number, color: string, dist: number) {
  const root = layer();
  for (let i = 0; i < count; i++) {
    const s = document.createElement("i");
    s.className = "sy-spark";
    const a = (360 / count) * i + Math.random() * 18;
    s.style.cssText = `left:${x}px;top:${y}px;--a:${a}deg;--d:${dist + Math.random() * dist * 0.6}px;background:${color}`;
    root.appendChild(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
  }
}

export function Interactions() {
  const router = useRouter();
  const pathname = usePathname();
  const barRef = useRef<HTMLDivElement | null>(null);
  const showBar = pathname !== "/" && pathname !== "/login" && pathname !== "/onboarding";

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let magRaf = 0;
    let lastMove: PointerEvent | null = null;
    let tiltEl: HTMLElement | null = null;

    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
      delete el.dataset.tilting;
    };

    const applyMagnet = () => {
      magRaf = 0;
      const e = lastMove;
      if (!e) return;
      document.querySelectorAll<HTMLElement>(MAGNET).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const reach = Math.max(r.width, r.height) / 2 + 36;
        if (Math.hypot(dx, dy) < reach) {
          const tx = Math.max(-5, Math.min(5, dx * 0.18));
          const ty = Math.max(-4, Math.min(4, dy * 0.15));
          el.style.translate = `${tx}px ${ty}px`;
          el.dataset.mag = "1";
        } else if (el.dataset.mag) {
          el.style.translate = "";
          delete el.dataset.mag;
        }
      });
    };

    const onMove = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!fine) return;
      // spotlight
      const spot = t?.closest<HTMLElement>(SPOT);
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
        spot.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      if (!fxOn() || e.pointerType !== "mouse") return;
      // tilt + kilau
      const tilt = t?.closest<HTMLElement>("[data-tilt]") ?? null;
      if (tiltEl && tiltEl !== tilt) resetTilt(tiltEl);
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        tilt.style.setProperty("--ry", `${(px - 0.5) * 12}deg`);
        tilt.style.setProperty("--rx", `${-(py - 0.5) * 12}deg`);
        tilt.style.setProperty("--gx", `${px * 100}%`);
        tilt.style.setProperty("--gy", `${py * 100}%`);
        tilt.dataset.tilting = "1";
      }
      tiltEl = tilt;
      // magnet
      lastMove = e;
      if (!magRaf) magRaf = requestAnimationFrame(applyMagnet);
    };

    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      const dis = (el: Element | null) => !el || (el as HTMLButtonElement).disabled;

      const rip = t?.closest<HTMLElement>(RIPPLE);
      if (rip && !dis(rip)) {
        const r = rip.getBoundingClientRect();
        const dot = document.createElement("span");
        dot.className = "sy-ripple-dot";
        dot.style.left = `${e.clientX - r.left}px`;
        dot.style.top = `${e.clientY - r.top}px`;
        rip.appendChild(dot);
        dot.addEventListener("animationend", () => dot.remove(), { once: true });
      }
      if (!fxOn()) return;
      const hap = t?.closest(HAPTIC);
      if (hap && !dis(hap)) haptic("tap");
      const sp = t?.closest(SPARK);
      if (sp && !dis(sp)) sparks(e.clientX, e.clientY, 7, "var(--rn-accent)", 22);
    };

    const onBurst = (e: Event) => {
      if (!fxOn()) return;
      const d = (e as CustomEvent<{ x?: number; y?: number; count?: number }>).detail ?? {};
      const x = d.x ?? window.innerWidth / 2;
      const y = d.y ?? window.innerHeight * 0.32;
      sparks(x, y, d.count ?? 22, "var(--rn-amber)", 70);
      window.setTimeout(() => sparks(x, y, 14, "var(--rn-accent)", 46), 90);
    };

    let armed = false;
    let timer = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (!armed) {
        if (k === "g") {
          armed = true;
          window.clearTimeout(timer);
          timer = window.setTimeout(() => (armed = false), 1000);
        }
        return;
      }
      armed = false;
      if (ROUTES[k]) {
        e.preventDefault();
        router.push(ROUTES[k]);
      }
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    window.addEventListener("syn_burst", onBurst);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("syn_burst", onBurst);
      window.clearTimeout(timer);
      if (magRaf) cancelAnimationFrame(magRaf);
      resetTilt(tiltEl);
      document.querySelector(".sy-spark-layer")?.remove();
    };
  }, [router]);

  useEffect(() => {
    if (!showBar) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [showBar, pathname]);

  return showBar ? <div ref={barRef} className="sy-scroll" aria-hidden="true" /> : null;
}
