/**
 * lib/synapse/fx.ts — pengaturan dan pemicu efek interaktif (percikan, getar).
 * Satu saklar: localStorage "syn_fx" = "0" mematikan semua efek tambahan.
 */
export function fxOn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return localStorage.getItem("syn_fx") !== "0";
  } catch {
    return true;
  }
}

export function setFx(on: boolean): void {
  try {
    localStorage.setItem("syn_fx", on ? "1" : "0");
  } catch {
    /* abaikan */
  }
}

/** Getaran ringan (Android/Chrome; iOS Safari tidak mendukung). */
export function haptic(kind: "tap" | "good" | "bad" = "tap"): void {
  if (!fxOn() || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(kind === "tap" ? 8 : kind === "good" ? [10, 40, 14] : [38]);
  } catch {
    /* abaikan */
  }
}

/** Ledakan percikan perayaan. Tanpa koordinat = tengah atas layar. */
export function burst(x?: number, y?: number, count = 22): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("syn_burst", { detail: { x, y, count } }));
}
