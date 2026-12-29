/**
 * lib/bank/server/quota.ts — kuota harian per akun (BANK_DAILY_CALLS, default 20).
 * Penghitung atomik disimpan di Firestore: /users/{uid}/ai_usage/{hari}, lewat REST dengan token
 * pengguna (aturan Firestore yang ada sudah mengizinkan). Bersifat "lunak": bila penyimpanan
 * gagal diakses, permintaan tetap diizinkan (pagar utamanya adalah allowlist email).
 */
import type { BankUser } from "./auth";

export async function spendCall(user: BankUser): Promise<{ ok: boolean; used?: number; cap: number }> {
  const cap = Number(process.env.BANK_DAILY_CALLS ?? 20);
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return { ok: true, cap };
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const name = `projects/${projectId}/databases/(default)/documents/users/${user.uid}/ai_usage/${day}`;
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.idToken}` },
      body: JSON.stringify({ writes: [{ transform: { document: name, fieldTransforms: [{ fieldPath: "calls", increment: { integerValue: "1" } }] } }] }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn("[bank] kuota tidak tercatat:", res.status);
      return { ok: true, cap };
    }
    const data = (await res.json()) as { writeResults?: { transformResults?: { integerValue?: string }[] }[] };
    const used = Number(data.writeResults?.[0]?.transformResults?.[0]?.integerValue ?? 0);
    return { ok: used <= cap, used, cap };
  } catch (e) {
    console.warn("[bank] kuota gagal:", e);
    return { ok: true, cap };
  }
}
