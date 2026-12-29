/**
 * components/synapse/GooeySegments.tsx — efek "gooey" untuk semua kontrol segmen (.sy-seg),
 * mis. Semua / Baru / Salah dan 10 / 20 / 40. Pil terang berpindah ke pilihan baru sambil
 * memecah diri menjadi tetesan cairan (filter SVG blur + ambang alfa, partikel via Web Animations).
 * Dipasang sekali di layout; mengamati perubahan aria-pressed / aria-selected sehingga halaman
 * tidak perlu diubah. Terinspirasi GooeyNav (ReactBits), tanpa dependensi.
 */
"use client";

import { useEffect } from "react";
import { fxOn } from "@/lib/synapse/fx";

const ACTIVE = 'button[aria-pressed="true"], button[aria-selected="true"]';
const FILTER_ID = "sy-goo-seg";

interface Box { x: number; y: number; w: number; h: number }
interface State { goo: HTMLElement; pill: HTMLElement; prev: Box | null; ready: boolean; ro: ResizeObserver }

export function GooeySegments() {
  useEffect(() => {
    const states = new WeakMap<HTMLElement, State>();
    const live = new Set<HTMLElement>();

    const holder = document.createElement("div");
    holder.setAttribute("aria-hidden", "true");
    holder.innerHTML = `<svg width="0" height="0" style="position:absolute" focusable="false"><defs><filter id="${FILTER_ID}" filterUnits="userSpaceOnUse" x="-120" y="-160" width="3000" height="420" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter></defs></svg>`;
    document.body.appendChild(holder);

    const sync = (seg: HTMLElement, animate: boolean) => {
      const st = states.get(seg);
      if (!st) return;
      const btn = seg.querySelector<HTMLElement>(ACTIVE);
      if (!btn || btn.offsetWidth === 0) {
        st.pill.style.opacity = "0";
        st.prev = null;
        return;
      }
      const box: Box = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
      if (!st.ready) {
        st.pill.style.transition = "none";
        st.ready = true;
        requestAnimationFrame(() => requestAnimationFrame(() => (st.pill.style.transition = "")));
      }
      st.pill.style.opacity = "1";
      st.pill.style.width = `${box.w}px`;
      st.pill.style.height = `${box.h}px`;
      st.pill.style.transform = `translate(${box.x}px, ${box.y}px)`;

      const p = st.prev;
      st.prev = box;
      if (!animate || !p || (p.x === box.x && p.w === box.w) || !fxOn()) return;

      st.pill.animate(
        [{ scale: "1 1" }, { scale: "1.12 0.9", offset: 0.35 }, { scale: "0.97 1.04", offset: 0.7 }, { scale: "1 1" }],
        { duration: 560, easing: "ease-in-out" },
      );
      const x0 = p.x + p.w / 2;
      const x1 = box.x + box.w / 2;
      const y = box.y + box.h / 2;
      const count = 9;
      for (let i = 0; i < count; i++) {
        const el = document.createElement("i");
        el.className = "sy-seg-p";
        const size = 5 + Math.random() * 8;
        el.style.width = el.style.height = `${size}px`;
        el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
        st.goo.appendChild(el);
        const mx = x0 + (x1 - x0) * (0.25 + Math.random() * 0.5);
        const my = y + (Math.random() - 0.5) * 2 * 20;
        const a = el.animate(
          [
            { transform: `translate(${x0}px, ${y}px) scale(1)` },
            { transform: `translate(${mx}px, ${my}px) scale(${0.6 + Math.random() * 0.6})`, offset: 0.45 },
            { transform: `translate(${x1 + (Math.random() - 0.5) * box.w * 0.4}px, ${y + (Math.random() - 0.5) * box.h * 0.4}px) scale(0)` },
          ],
          { duration: 520 + Math.random() * 220, delay: Math.random() * 70, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
        );
        a.onfinish = () => el.remove();
      }
    };

    const enhance = (seg: HTMLElement) => {
      if (states.has(seg) || seg.closest(".sy-bs")) return;
      const goo = document.createElement("div");
      goo.className = "sy-seg-goo";
      goo.setAttribute("aria-hidden", "true");
      goo.style.filter = `url(#${FILTER_ID})`;
      const pill = document.createElement("div");
      pill.className = "sy-seg-pill";
      goo.appendChild(pill);
      seg.prepend(goo);
      seg.dataset.goo = "1";
      const ro = new ResizeObserver(() => sync(seg, false));
      ro.observe(seg);
      states.set(seg, { goo, pill, prev: null, ready: false, ro });
      live.add(seg);
      sync(seg, false);
    };

    const scan = (root: ParentNode) => root.querySelectorAll<HTMLElement>(".sy-seg").forEach(enhance);
    scan(document);

    let raf = 0;
    const pending = new Map<HTMLElement, boolean>();
    const flush = () => {
      raf = 0;
      pending.forEach((animate, seg) => {
        if (!seg.isConnected) {
          states.get(seg)?.ro.disconnect();
          live.delete(seg);
          return;
        }
        enhance(seg);
        sync(seg, animate);
      });
      pending.clear();
    };
    const queue = (seg: HTMLElement, animate: boolean) => {
      pending.set(seg, (pending.get(seg) ?? false) || animate);
      if (!raf) raf = requestAnimationFrame(flush);
    };

    const mo = new MutationObserver((list) => {
      for (const m of list) {
        const target = m.target as HTMLElement;
        if (target.closest?.(".sy-seg-goo")) continue;
        if (m.type === "attributes") {
          const seg = target.closest<HTMLElement>(".sy-seg");
          if (seg) queue(seg, true);
        } else {
          m.addedNodes.forEach((n) => {
            if (!(n instanceof HTMLElement) || n.classList.contains("sy-seg-goo") || n.classList.contains("sy-seg-p")) return;
            if (n.classList.contains("sy-seg")) queue(n, false);
            n.querySelectorAll?.<HTMLElement>(".sy-seg").forEach((s) => queue(s, false));
          });
          const seg = target.closest?.<HTMLElement>(".sy-seg");
          if (seg) queue(seg, false);
        }
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "aria-selected"] });
    const onResize = () => live.forEach((s) => sync(s, false));
    window.addEventListener("resize", onResize);

    return () => {
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
      live.forEach((seg) => {
        states.get(seg)?.ro.disconnect();
        states.get(seg)?.goo.remove();
        delete seg.dataset.goo;
      });
      holder.remove();
    };
  }, []);

  return null;
}
