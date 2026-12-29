/**
 * lib/bank/client.ts — pemanggil /api/bank/* dari browser dengan token login Firebase.
 */
"use client";

import { auth } from "@/lib/firebase/client";
import type { Question } from "@/lib/synapse/types";

export async function callBank(path: "generate" | "normalize", body: Record<string, unknown>): Promise<Question[]> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Masuk dulu.");
  const res = await fetch(`/api/bank/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { questions?: Question[]; error?: string };
  if (!res.ok) throw new Error(data.error ?? `Gagal (${res.status}).`);
  return data.questions ?? [];
}
