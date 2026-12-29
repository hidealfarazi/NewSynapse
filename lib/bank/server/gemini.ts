/**
 * lib/bank/server/gemini.ts — pemanggil Gemini khusus Bank Soal (mode JSON).
 * Terpisah dari lib/ai agar tidak berebut anggaran harian dengan hero rekomendasi.
 */
export class BankAiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
  ) {
    super(message);
  }
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
}

export async function generateJson(system: string, user: string, maxTokens = 7000, temperature = 0.6): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new BankAiError(503, "GEMINI_API_KEY belum diisi di .env.local.", "no_key");
  const model = process.env.GEMINI_MODEL ?? "gemini-3.7-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (res.status === 429) throw new BankAiError(429, "Kuota Gemini sedang habis. Coba lagi nanti.", "gemini_rate");
  if (!res.ok) throw new BankAiError(502, `Gemini ${res.status} (model ${model}): ${(await res.text()).slice(0, 200)}`, "upstream");
  const data = (await res.json()) as GeminiResponse;
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  if (!text) throw new BankAiError(502, "Gemini tidak mengembalikan isi.", "empty");
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, ""));
  } catch {
    throw new BankAiError(502, "Format jawaban AI tidak valid. Coba lagi.", "bad_json");
  }
}
