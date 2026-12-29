/**
 * components/synapse/CardsClient.tsx — Flashcard dengan spaced repetition (SM-2 ringan).
 * Tab: Ulas (antrean jatuh tempo), Pustaka, Tambah (manual + impor istilah dari materi).
 * Pintasan keyboard saat ulas: Spasi balik kartu, 1-4 menilai.
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { deleteCard, listCards, listChecklist, listMaterials, saveCard } from "@/lib/repo";
import { useProfile } from "@/components/synapse/ProfileProvider";
import { PageHead } from "@/components/PageHead";
import { Skeleton } from "@/components/synapse/Skeleton";
import { subjectLabel } from "@/lib/synapse/curriculum";
import { burst, haptic } from "@/lib/synapse/fx";
import { newCard, previewInterval, RATING_LABEL, schedule, isDue, type Rating } from "@/lib/synapse/srs";
import type { Card } from "@/lib/synapse/types";

type Tab = "ulas" | "pustaka" | "tambah";
interface Term {
  key: string;
  title: string;
  material: string;
}

export function CardsClient() {
  const { profile } = useProfile();
  const subjectOptions = useMemo(() => [...(profile?.subjects ?? []), "umum"], [profile]);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [tab, setTab] = useState<Tab>("ulas");
  const [queue, setQueue] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ active: false, x0: 0, dx: 0, moved: false });
  const [done, setDone] = useState(0);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [subject, setSubject] = useState("umum");
  const [terms, setTerms] = useState<Term[]>([]);
  const [termAnswers, setTermAnswers] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [list, materials] = await Promise.all([listCards(), listMaterials()]);
    setCards(list);
    setQueue(list.filter((c) => isDue(c)).sort((a, b) => a.due.localeCompare(b.due)).map((c) => c.id));
    const sets = await Promise.all(
      materials.map(async (m) => (await listChecklist("material", m.id)).filter((i) => i.kind === "term").map((i) => ({ key: i.id, title: i.title, material: m.title }))),
    );
    setTerms(sets.flat());
  }, []);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data akun saat halaman dibuka
    load().catch(() => alive && setCards([]));
    return () => {
      alive = false;
    };
  }, [load]);

  const byId = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const current = queue.length > 0 ? byId.get(queue[0]) : undefined;
  const existingFronts = useMemo(() => new Set((cards ?? []).map((c) => c.front.trim().toLowerCase())), [cards]);
  const importable = terms.filter((t) => !existingFronts.has(t.title.trim().toLowerCase()));
  const nextDue = useMemo(() => (cards ?? []).map((c) => c.due).sort()[0], [cards]);

  const rate = useCallback(
    async (rating: Rating) => {
      if (!current) return;
      const updated = schedule(current, rating);
      setCards((prev) => (prev ?? []).map((c) => (c.id === updated.id ? updated : c)));
      setFlipped(false);
      setDone((d) => d + 1);
      setQueue((q) => (rating === 0 ? [...q.slice(1), q[0]] : q.slice(1)));
      haptic(rating === 0 ? "bad" : "good");
      if (rating !== 0 && queue.length === 1) burst();
      await saveCard(updated);
    },
    [current, queue.length],
  );

  useEffect(() => {
    if (tab !== "ulas" || !current) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        void rate((Number(e.key) - 1) as Rating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, current, flipped, rate]);

  // Swipe kartu (HP dan mouse): kanan = Bagus, kiri = Lagi. Aktif setelah kartu dibalik.
  const resetDeck = () => {
    const el = deckRef.current;
    if (!el) return;
    el.style.translate = "";
    el.style.rotate = "";
    el.style.opacity = "";
    el.style.transition = "";
    el.style.setProperty("--sw-l", "0");
    el.style.setProperty("--sw-r", "0");
  };
  const onDeckDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!flipped || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { active: true, x0: e.clientX, dx: 0, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDeckMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    d.dx = e.clientX - d.x0;
    if (Math.abs(d.dx) > 10) d.moved = true;
    const el = deckRef.current;
    if (!el || !d.moved) return;
    el.style.translate = `${d.dx}px 0`;
    el.style.rotate = `${d.dx / 24}deg`;
    el.style.setProperty("--sw-l", String(Math.min(1, Math.max(0, -d.dx / 90))));
    el.style.setProperty("--sw-r", String(Math.min(1, Math.max(0, d.dx / 90))));
  };
  const onDeckUp = () => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    const el = deckRef.current;
    if (!el) return;
    if (Math.abs(d.dx) > 90) {
      const right = d.dx > 0;
      el.style.transition = "translate 0.28s var(--sy-ease), rotate 0.28s var(--sy-ease), opacity 0.28s";
      el.style.translate = `${right ? 520 : -520}px 0`;
      el.style.rotate = `${right ? 18 : -18}deg`;
      el.style.opacity = "0";
      window.setTimeout(() => {
        resetDeck();
        void rate(right ? 2 : 0);
      }, 200);
    } else if (d.moved) {
      el.style.transition = "translate 0.45s var(--sy-spring), rotate 0.45s var(--sy-spring)";
      el.style.translate = "";
      el.style.rotate = "";
      el.style.setProperty("--sw-l", "0");
      el.style.setProperty("--sw-r", "0");
      window.setTimeout(() => (el.style.transition = ""), 480);
    }
  };

  const add = async () => {
    if (!front.trim() || !back.trim()) {
      setMsg("Isi sisi depan dan belakang.");
      return;
    }
    const card = newCard(front.trim(), back.trim(), subject);
    await saveCard(card);
    setCards((p) => [...(p ?? []), card]);
    setQueue((q) => [...q, card.id]);
    setFront("");
    setBack("");
    setMsg("Kartu ditambahkan.");
  };

  const importTerm = async (t: Term) => {
    const answer = (termAnswers[t.key] ?? "").trim();
    if (!answer) return;
    const card = newCard(t.title, answer, subject);
    await saveCard(card);
    setCards((p) => [...(p ?? []), card]);
    setQueue((q) => [...q, card.id]);
    setTermAnswers((a) => ({ ...a, [t.key]: "" }));
  };

  const remove = async (id: string) => {
    await deleteCard(id);
    setCards((p) => (p ?? []).filter((c) => c.id !== id));
    setQueue((q) => q.filter((x) => x !== id));
  };

  return (
    <div className="sy-page">
      <PageHead section="Kartu" title="Ingat lebih lama, usaha lebih sedikit." sub="Kartu muncul tepat sebelum kamu lupa. Makin mudah, makin jarang muncul." />

      <div className="sy-seg" role="tablist" aria-label="Bagian kartu" style={{ alignSelf: "flex-start" }}>
        {([
          ["ulas", `Ulas${queue.length ? ` · ${queue.length}` : ""}`],
          ["pustaka", `Pustaka${cards ? ` · ${cards.length}` : ""}`],
          ["tambah", "Tambah"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {cards === null && <Skeleton height={320} />}

      {cards !== null && tab === "ulas" && (
        <section className="sy-section sy-enter">
          {current ? (
            <>
              <div className="sy-section-head">
                <span className="sy-eyebrow">{subjectLabel(current.subject)}</span>
                <span className="sy-eyebrow sy-num">Sisa <b>{queue.length}</b> · selesai {done}</span>
              </div>
              <div className="sy-deck" ref={deckRef} data-tilt="" onPointerDown={onDeckDown} onPointerMove={onDeckMove} onPointerUp={onDeckUp} onPointerCancel={onDeckUp}>
                <span className="sy-swipe-hint l" aria-hidden="true">Lagi</span>
                <span className="sy-swipe-hint r" aria-hidden="true">Bagus</span>
                <div className="sy-flip" data-flipped={flipped} onClick={() => { if (drag.current.moved) { drag.current.moved = false; return; } setFlipped((f) => !f); }} role="button" tabIndex={0} aria-label={flipped ? "Balik ke pertanyaan" : "Lihat jawaban"} onKeyDown={(e) => e.key === "Enter" && setFlipped((f) => !f)}>
                  <div className="sy-face">
                    <span className="sy-eyebrow">Pertanyaan</span>
                    <p>{current.front}</p>
                    <span className="sy-eyebrow">Ketuk atau tekan spasi</span>
                  </div>
                  <div className="sy-face back">
                    <span className="sy-eyebrow">Jawaban</span>
                    <p>{current.back}</p>
                    <span className="sy-eyebrow">Seberapa mudah? Geser kanan = bagus, kiri = lagi</span>
                  </div>
                </div>
              </div>
              <div className="sy-rate" style={{ opacity: flipped ? 1 : 0.3, pointerEvents: flipped ? "auto" : "none" }}>
                {([0, 1, 2, 3] as Rating[]).map((r) => (
                  <button key={r} type="button" onClick={() => rate(r)} disabled={!flipped}>
                    {RATING_LABEL[r]}
                    <small>{previewInterval(current, r)}</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="sy-panel sy-panel-glow" style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
              <h2 className="sy-h2">{cards.length === 0 ? "Belum ada kartu." : "Semua sudah diulas."}</h2>
              <p className="sy-lead" style={{ margin: "1rem auto 1.75rem" }}>
                {cards.length === 0
                  ? "Buat kartu pertamamu atau impor istilah dari materi."
                  : done > 0
                    ? `${done} penilaian hari ini. ${nextDue ? `Kartu berikutnya jatuh tempo ${new Date(nextDue + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" })}.` : ""}`
                    : nextDue
                      ? `Kartu berikutnya jatuh tempo ${new Date(nextDue + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" })}.`
                      : ""}
              </p>
              <button type="button" className="sy-btn sy-btn-solid" onClick={() => setTab("tambah")}>
                Tambah kartu
              </button>
            </div>
          )}
        </section>
      )}

      {cards !== null && tab === "pustaka" && (
        <section className="sy-section sy-enter">
          {cards.length === 0 ? (
            <p className="sy-empty">Pustaka kosong.</p>
          ) : (
            <div className="sy-list">
              {[...cards]
                .sort((a, b) => a.due.localeCompare(b.due))
                .map((c) => (
                  <div className="sy-row" key={c.id}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{c.front}</div>
                      <div className="sy-eyebrow" style={{ marginTop: "0.35rem" }}>
                        {subjectLabel(c.subject)} · {isDue(c) ? "jatuh tempo" : `${c.due.slice(5)} · interval ${c.interval}h`}
                      </div>
                    </div>
                    <button type="button" className="sy-btn sy-btn-quiet sy-btn-sm" onClick={() => remove(c.id)} aria-label={`Hapus kartu ${c.front}`}>
                      Hapus
                    </button>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}

      {cards !== null && tab === "tambah" && (
        <section className="sy-section sy-enter">
          <label className="sy-label">
            <span className="sy-eyebrow">Mapel</span>
            <select className="sy-select" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjectOptions.map((id) => (
                <option key={id} value={id}>
                  {subjectLabel(id)}
                </option>
              ))}
            </select>
          </label>
          <label className="sy-label">
            <span className="sy-eyebrow">Depan (pertanyaan / istilah)</span>
            <input className="sy-input" value={front} maxLength={200} onChange={(e) => setFront(e.target.value)} />
          </label>
          <label className="sy-label">
            <span className="sy-eyebrow">Belakang (jawaban)</span>
            <textarea className="sy-textarea" value={back} maxLength={600} onChange={(e) => setBack(e.target.value)} />
          </label>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            <button type="button" className="sy-btn sy-btn-solid" onClick={add}>
              Simpan kartu
            </button>
            {msg && <span className="sy-eyebrow" role="status">{msg}</span>}
          </div>

          <div className="sy-section-head" style={{ marginTop: "1.5rem" }}>
            <h2 className="sy-h2">Dari istilah materi</h2>
            <span className="sy-eyebrow">{importable.length} istilah</span>
          </div>
          {importable.length === 0 ? (
            <p className="sy-empty">Tidak ada istilah baru. Tambahkan istilah di halaman Belajar, lalu kembali ke sini.</p>
          ) : (
            <div className="sy-list">
              {importable.map((t) => (
                <div className="sy-row" key={t.key} style={{ flexDirection: "column", alignItems: "stretch", gap: "0.75rem" }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                    <div className="sy-eyebrow" style={{ marginTop: "0.3rem" }}>{t.material}</div>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <input className="sy-input" placeholder="Jawaban / definisi" value={termAnswers[t.key] ?? ""} onChange={(e) => setTermAnswers((a) => ({ ...a, [t.key]: e.target.value }))} />
                    <button type="button" className="sy-btn sy-btn-quiet" onClick={() => importTerm(t)} disabled={!(termAnswers[t.key] ?? "").trim()}>
                      Jadikan kartu
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
