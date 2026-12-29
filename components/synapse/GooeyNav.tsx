/**
 * components/synapse/GooeyNav.tsx — navigasi dengan pil aktif yang "pecah jadi cairan" dan mengalir
 * ke item yang dipilih. Terinspirasi GooeyNav (ReactBits), ditulis ulang tanpa dependensi:
 * efek goo = filter SVG (blur + ambang alfa) pada lapisan berisi pil dan partikel; partikel dianimasikan
 * dengan Web Animations API (transform/opacity). Item berlebar sama agar pil cukup bergeser dengan transform.
 */
"use client";

import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { fxOn } from "@/lib/synapse/fx";

export interface GooeyItem {
  key: string;
  label: string;
  icon: ReactNode;
  href?: string; // tanpa href = tombol (mis. membuka menu)
  tour?: string; // atribut data-tour untuk tur sorot
}

interface Props {
  items: GooeyItem[];
  activeIndex: number; // -1 = tidak ada yang aktif
  onItemClick?: (index: number, item: GooeyItem) => void;
  particleCount?: number;
  spread?: number; // jarak lontar partikel (px)
  animationTime?: number; // ms
  timeVariance?: number; // ms
  gooeyness?: number; // 0..1
  wobble?: number; // 0..1, kekenyalan pil
  ariaLabel?: string;
}

export function GooeyNav({ items, activeIndex, onItemClick, particleCount = 12, spread = 44, animationTime = 600, timeVariance = 250, gooeyness = 0.5, wobble = 0.5, ariaLabel = "Navigasi utama" }: Props) {
  const filterId = `sy-goo-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const gooRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const prev = useRef(activeIndex);
  const n = items.length;

  useEffect(() => {
    const from = prev.current;
    prev.current = activeIndex;
    if (from === activeIndex || from < 0 || activeIndex < 0 || !fxOn()) return;
    const track = trackRef.current;
    const goo = gooRef.current;
    const pill = pillRef.current;
    if (!track || !goo || !pill) return;

    const w = track.clientWidth / n;
    const h = track.clientHeight;
    const x0 = (from + 0.5) * w;
    const x1 = (activeIndex + 0.5) * w;
    const y = h / 2;

    if (wobble > 0) {
      const k = wobble * 0.3;
      pill.animate(
        [
          { scale: "1 1" },
          { scale: `${1 + k} ${1 - k * 0.6}`, offset: 0.35 },
          { scale: `${1 - k * 0.25} ${1 + k * 0.3}`, offset: 0.7 },
          { scale: "1 1" },
        ],
        { duration: animationTime, easing: "ease-in-out" },
      );
    }

    for (let i = 0; i < particleCount; i++) {
      const el = document.createElement("i");
      el.className = "sy-gnav-p";
      const size = 7 + Math.random() * 11;
      el.style.width = el.style.height = `${size}px`;
      el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
      goo.appendChild(el);
      const dur = Math.max(250, animationTime + (Math.random() * 2 - 1) * timeVariance);
      const mx = x0 + (x1 - x0) * (0.25 + Math.random() * 0.5);
      const my = y + (Math.random() - 0.5) * 2 * spread;
      const jitter = (Math.random() - 0.5) * w * 0.5;
      const a = el.animate(
        [
          { transform: `translate(${x0}px, ${y}px) scale(1)` },
          { transform: `translate(${mx}px, ${my}px) scale(${0.6 + Math.random() * 0.6})`, offset: 0.45 },
          { transform: `translate(${x1 + jitter}px, ${y + (Math.random() - 0.5) * h * 0.3}px) scale(0)` },
        ],
        { duration: dur, delay: Math.random() * animationTime * 0.15, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
      );
      a.onfinish = () => el.remove();
    }
  }, [activeIndex, n, particleCount, spread, animationTime, timeVariance, wobble]);

  const alpha = 12 + gooeyness * 12;
  const style = { ["--n" as string]: n, ["--i" as string]: Math.max(0, activeIndex), ["--t" as string]: `${animationTime}ms` } as CSSProperties;

  return (
    <nav className="sy-gnav" aria-label={ariaLabel}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} filterUnits="userSpaceOnUse" x="-160" y="-200" width="4000" height="520" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={4 + gooeyness * 6} result="b" />
            <feColorMatrix in="b" mode="matrix" values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${alpha} -${(alpha * 0.39).toFixed(1)}`} result="g" />
            <feComposite in="SourceGraphic" in2="g" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div className="sy-gnav-track" ref={trackRef} style={style}>
        <div className="sy-gnav-goo" ref={gooRef} style={{ filter: `url(#${filterId})` }} aria-hidden="true">
          <div className="sy-gnav-pill" ref={pillRef} style={{ opacity: activeIndex < 0 ? 0 : 1 }} />
        </div>
        {items.map((item, i) => {
          const active = i === activeIndex;
          const common = {
            className: "sy-gnav-item",
            "data-active": active,
            "data-tour": item.tour,
            "aria-current": active ? ("page" as const) : undefined,
          };
          const inner = (
            <>
              {item.icon}
              <span>{item.label}</span>
            </>
          );
          return item.href ? (
            <Link key={item.key} href={item.href} {...common} onClick={() => onItemClick?.(i, item)}>
              {inner}
            </Link>
          ) : (
            <button key={item.key} type="button" {...common} aria-haspopup="dialog" onClick={() => onItemClick?.(i, item)}>
              {inner}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
