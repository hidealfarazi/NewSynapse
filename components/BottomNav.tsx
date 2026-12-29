/**
 * components/BottomNav.tsx
 * Navigasi Synapse: dock melayang 6 tab di HP (<1024px), rail kiri di desktop.
 * "Lainnya" membuka sheet berisi Jadwal, Kartu, Statistik, Arsip, ubah target, atmosfer hujan, efek, tur, akun.
 */
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AccountPanel } from "@/components/AccountPanel";
import { useRainEnabled } from "@/lib/rainPref";
import { fxOn, setFx } from "@/lib/synapse/fx";

const ICONS: Record<string, ReactNode> = {
  today: (<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></svg>),
  pr: (<svg viewBox="0 0 24 24"><path d="M4 12.5 9 17.5 20 6.5" /></svg>),
  quiz: (<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></svg>),
  focus: (<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5" /><path d="M12 9v4l2.5 1.5M9.5 2.5h5" /></svg>),
  learn: (<svg viewBox="0 0 24 24"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5z" /></svg>),
  more: (<svg viewBox="0 0 24 24"><path d="M4 8h16M4 16h10" /></svg>),
};

const TABS = [
  { href: "/", label: "Hari Ini", icon: "today" },
  { href: "/pr", label: "PR", icon: "pr" },
  { href: "/soal", label: "Soal", icon: "quiz" },
  { href: "/fokus", label: "Fokus", icon: "focus" },
  { href: "/belajar", label: "Belajar", icon: "learn" },
];

const TOUR_KEY: Record<string, string> = { "/soal": "nav-soal", "/fokus": "nav-fokus" };

const MORE_LINKS = [
  { href: "/jadwal", label: "Jadwal", note: "Kelas & tenggat" },
  { href: "/kartu", label: "Kartu", note: "Ulang berjarak" },
  { href: "/statistik", label: "Statistik", note: "Streak & minggu ini" },
  { href: "/arsip", label: "Arsip", note: "Tugas selesai" },
  { href: "/onboarding", label: "Target", note: "TKA · SNBT" },
];

const MORE_PATHS = ["/jadwal", "/kartu", "/statistik", "/arsip", "/more", "/onboarding"];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const rainEnabled = useRainEnabled();
  const [fx, setFxState] = useState(() => fxOn());

  if (pathname === "/login" || pathname === "/onboarding") return null;

  const toggleRain = () => {
    try {
      localStorage.setItem("rn_rain_enabled", String(!rainEnabled));
    } catch {
      /* abaikan */
    }
    window.dispatchEvent(new Event("rn_rain_toggle"));
  };

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const moreActive = MORE_PATHS.some((p) => isActive(p));

  return (
    <>
      <nav aria-label="Navigasi utama" className="sy-dock">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className="sy-dock-item" data-tour={TOUR_KEY[t.href]} aria-current={isActive(t.href) ? "page" : undefined}>
            {ICONS[t.icon]}
            <span>{t.label}</span>
          </Link>
        ))}
        <button type="button" className="sy-dock-item" data-tour="nav-more" aria-current={moreActive ? "page" : undefined} aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
          {ICONS.more}
          <span>Lainnya</span>
        </button>
      </nav>

      <aside aria-label="Navigasi samping" className="sy-rail">
        <Link href="/" className="sy-rail-logo" aria-label="Synapse">
          s.
        </Link>
        <div className="sy-rail-nav">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className="sy-rail-item" data-tour={TOUR_KEY[t.href]} aria-current={isActive(t.href) ? "page" : undefined} aria-label={t.label}>
              {ICONS[t.icon]}
              <span className="tip">{t.label}</span>
            </Link>
          ))}
        </div>
        <button type="button" className="sy-rail-item" data-tour="nav-more" aria-current={moreActive ? "page" : undefined} aria-label="Lainnya" onClick={() => setSheetOpen(true)}>
          {ICONS.more}
          <span className="tip">Lainnya</span>
        </button>
      </aside>

      {sheetOpen && (
        <div className="sy-sheet-scrim" onClick={() => setSheetOpen(false)}>
          <div className="sy-sheet" role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="sy-eyebrow">Menu</span>
              <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={() => setSheetOpen(false)} aria-label="Tutup menu">
                Tutup
              </button>
            </div>
            <nav style={{ display: "flex", flexDirection: "column" }}>
              {MORE_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="sy-menu-link" onClick={() => setSheetOpen(false)}>
                  <span>{l.label}</span>
                  <small>{l.note}</small>
                </Link>
              ))}
            </nav>
            <div className="sy-row">
              <div>
                <div style={{ fontWeight: 600 }}>Atmosfer Hujan</div>
                <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>Video latar</div>
              </div>
              <button type="button" role="switch" aria-checked={rainEnabled} aria-label="Atmosfer Hujan" className={`sy-btn sy-btn-sm ${rainEnabled ? "sy-btn-accent" : "sy-btn-ghost"}`} onClick={toggleRain}>
                {rainEnabled ? "Nyala" : "Mati"}
              </button>
            </div>
            <div className="sy-row">
              <div>
                <div style={{ fontWeight: 600 }}>Efek interaktif</div>
                <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>Percikan, getar, tilt, goo</div>
              </div>
              <button type="button" role="switch" aria-checked={fx} aria-label="Efek interaktif" className={`sy-btn sy-btn-sm ${fx ? "sy-btn-accent" : "sy-btn-ghost"}`} onClick={() => { setFx(!fx); setFxState(!fx); }}>
                {fx ? "Nyala" : "Mati"}
              </button>
            </div>
            <button type="button" className="sy-btn sy-btn-ghost" onClick={() => { setSheetOpen(false); window.dispatchEvent(new Event("syn_tour_start")); if (pathname !== "/") router.push("/"); }}>
              Ulangi tur singkat
            </button>
            <AccountPanel />
          </div>
        </div>
      )}
    </>
  );
}
