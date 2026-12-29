/**
 * lib/bank/server/auth.ts — gerbang untuk route /api/bank/*.
 * 1) Verifikasi token login Firebase lewat REST (tanpa dependensi tambahan).
 * 2) Hanya email di BANK_ALLOWED_EMAILS yang boleh (atau BANK_ALLOW_ALL=true).
 */
export interface BankUser {
  uid: string;
  email: string | null;
  idToken: string;
}

const json = (status: number, error: string, code: string) => Response.json({ error, code }, { status });

export async function authorize(req: Request): Promise<BankUser | Response> {
  const header = req.headers.get("authorization") ?? "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!idToken) return json(401, "Masuk dulu untuk memakai fitur ini.", "no_token");

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) return json(503, "NEXT_PUBLIC_FIREBASE_API_KEY belum diisi.", "no_firebase_key");

  let uid = "";
  let email: string | null = null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return json(401, "Sesi login tidak valid. Masuk ulang.", "bad_token");
    const data = (await res.json()) as { users?: { localId?: string; email?: string }[] };
    uid = data.users?.[0]?.localId ?? "";
    email = data.users?.[0]?.email?.toLowerCase() ?? null;
  } catch {
    return json(502, "Gagal memverifikasi login. Coba lagi.", "verify_failed");
  }
  if (!uid) return json(401, "Sesi login tidak valid.", "bad_token");

  if (process.env.BANK_ALLOW_ALL !== "true") {
    const allowed = (process.env.BANK_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length === 0) return json(403, "Fitur AI belum dibuka: isi BANK_ALLOWED_EMAILS di .env.local.", "no_allowlist");
    if (!email || !allowed.includes(email)) return json(403, "Akunmu belum diizinkan memakai fitur AI.", "not_allowed");
  }
  return { uid, email, idToken };
}
