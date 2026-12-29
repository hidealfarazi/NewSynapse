/**
 * lib/bank/server/prompts.ts — instruksi Gemini untuk membuat dan merapikan soal.
 */
import { subjectLabel } from "@/lib/synapse/curriculum";

const GUIDE: Record<string, string> = {
  pu: "Penalaran Umum UTBK-SNBT: silogisme, penalaran logis, analitik (urutan/posisi/pengelompokan), deret dan pola. Setiap soal harus punya tepat satu jawaban yang dapat diverifikasi secara logis.",
  ppu: "Pengetahuan dan Pemahaman Umum UTBK-SNBT: makna kata, ide pokok, inferensi dan penalaran kontekstual dari bacaan pendek. Sertakan bacaan pendek bila perlu.",
  pbm: "Pemahaman Bacaan dan Menulis UTBK-SNBT: kalimat efektif, ejaan (PUEBI/KBBI), tanda baca, paragraf, kata hubung.",
  pk: "Pengetahuan Kuantitatif UTBK-SNBT: aritmetika, aljabar, geometri, statistika dan peluang dasar. Hitung jawaban dengan teliti dan tunjukkan langkah di pembahasan.",
  "lit-id": "Literasi Bahasa Indonesia UTBK-SNBT: SELALU sertakan bacaan (passage) 80-150 kata, soal tentang isi, simpulan, argumen, sikap penulis.",
  "lit-en": "Literasi Bahasa Inggris UTBK-SNBT: SELALU sertakan bacaan bahasa Inggris (passage) 80-150 kata; soal dan opsi dalam bahasa Inggris; pembahasan dalam bahasa Indonesia.",
  pm: "Penalaran Matematika UTBK-SNBT: soal kontekstual berbasis fungsi, aljabar, statistika, geometri, peluang. Hitung dengan teliti.",
  "tka-mat": "TKA Matematika SMA/SMK: aljabar, fungsi, barisan dan deret, eksponen dan logaritma, geometri, statistika.",
  "tka-bid": "TKA Bahasa Indonesia: teks, kebahasaan, kosakata, majas, ejaan.",
  "tka-big": "TKA Bahasa Inggris: grammar, vocabulary, reading comprehension; soal dalam bahasa Inggris, pembahasan dalam bahasa Indonesia.",
};

const SCHEMA = `Format keluaran: JSON saja, tanpa teks lain, berbentuk {"questions":[ ... ]}. Setiap soal:
{
  "kind": "pg" | "pgk" | "isian" | "bs",
  "topic": "string pendek",
  "passage": "bacaan (opsional)",
  "stem": "pertanyaan",
  "options": ["...", "..."],            // pg/pgk: 4-5 opsi tanpa huruf depan; bs: 2-4 pernyataan; isian: tidak ada
  "answer": ...,                         // pg: indeks mulai 0; pgk: array indeks; isian: array jawaban yang diterima (string); bs: array boolean sejajar dengan options
  "explanation": "pembahasan langkah demi langkah, ringkas",
  "difficulty": 1 | 2 | 3
}`;

export function generatePrompt(o: { subject: string; topic?: string; count: number; difficulty: number }) {
  const guide = GUIDE[o.subject] ?? `Mata uji ${subjectLabel(o.subject)}.`;
  const diff = o.difficulty >= 1 && o.difficulty <= 3 ? `Semua soal tingkat kesulitan ${o.difficulty} (1 mudah, 3 sulit).` : "Campur tingkat kesulitan 1 sampai 3.";
  return {
    system: `Kamu penyusun soal latihan untuk siswa SMA/SMK di Indonesia. ${guide}
Aturan: soal ORIGINAL buatanmu sendiri, bukan salinan soal resmi atau buku. Hanya satu kunci yang benar menurut kaidah. Periksa ulang hitungan sebelum menulis kunci. Variasikan jenis soal (dominan pg, selingi pgk/isian/bs bila cocok). Bahasa Indonesia, kecuali bacaan/soal Literasi Bahasa Inggris. Jangan memuat konten sensitif.
${SCHEMA}`,
    user: `Buat ${o.count} soal.${o.topic ? ` Topik: ${o.topic}.` : ""} ${diff}`,
  };
}

export function normalizePrompt(o: { subject: string; text: string }) {
  return {
    system: `Kamu perapi data soal. Pengguna menempelkan teks soal dalam bentuk apa pun (bisa hasil salin dari PDF, WhatsApp, buku, tabel, atau acak). Ubah menjadi soal terstruktur.
Aturan: jangan menambah atau mengubah isi pertanyaan dan opsi kecuali memperbaiki salah ketik jelas. Pertahankan bacaan (passage) bersama soal yang memakainya. Jika kunci jawaban ADA di teks, pakai itu. Jika TIDAK ada, tentukan sendiri dengan teliti dan set "needsReview": true. Jika pembahasan tidak ada, tulis pembahasan singkat. Abaikan teks yang bukan soal. Maksimal 30 soal. Mata uji bawaan: ${subjectLabel(o.subject)}.
${SCHEMA}
Tambahkan juga "needsReview": boolean pada tiap soal.`,
    user: o.text,
  };
}
