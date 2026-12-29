/**
 * lib/synapse/curriculum.ts — daftar mata uji TKA & UTBK-SNBT untuk onboarding.
 * Daftar TKA pilihan resmi berubah tiap tahun dan berbeda untuk SMA/SMK; di sini hanya
 * pilihan umum + kolom bebas. Selalu cek juknis resmi (tka.kemendikdasmen.go.id, snpmb.id).
 */
import type { ExamKind } from "./types";

export interface SubjectDef {
  id: string;
  label: string;
  short: string;
  exam: ExamKind;
  group: string;
}

export const SNBT_SUBJECTS: SubjectDef[] = [
  { id: "pu", label: "Penalaran Umum", short: "PU", exam: "SNBT", group: "TPS" },
  { id: "ppu", label: "Pengetahuan & Pemahaman Umum", short: "PPU", exam: "SNBT", group: "TPS" },
  { id: "pbm", label: "Pemahaman Bacaan & Menulis", short: "PBM", exam: "SNBT", group: "TPS" },
  { id: "pk", label: "Pengetahuan Kuantitatif", short: "PK", exam: "SNBT", group: "TPS" },
  { id: "lit-id", label: "Literasi Bahasa Indonesia", short: "LIT-ID", exam: "SNBT", group: "Literasi" },
  { id: "lit-en", label: "Literasi Bahasa Inggris", short: "LIT-EN", exam: "SNBT", group: "Literasi" },
  { id: "pm", label: "Penalaran Matematika", short: "PM", exam: "SNBT", group: "Matematika" },
];

export const TKA_SUBJECTS: SubjectDef[] = [
  { id: "tka-bid", label: "Bahasa Indonesia", short: "B.IND", exam: "TKA", group: "Wajib" },
  { id: "tka-mat", label: "Matematika", short: "MAT", exam: "TKA", group: "Wajib" },
  { id: "tka-big", label: "Bahasa Inggris", short: "B.ING", exam: "TKA", group: "Wajib" },
  { id: "tka-fis", label: "Fisika", short: "FIS", exam: "TKA", group: "Pilihan" },
  { id: "tka-kim", label: "Kimia", short: "KIM", exam: "TKA", group: "Pilihan" },
  { id: "tka-bio", label: "Biologi", short: "BIO", exam: "TKA", group: "Pilihan" },
  { id: "tka-eko", label: "Ekonomi", short: "EKO", exam: "TKA", group: "Pilihan" },
  { id: "tka-sos", label: "Sosiologi", short: "SOS", exam: "TKA", group: "Pilihan" },
  { id: "tka-geo", label: "Geografi", short: "GEO", exam: "TKA", group: "Pilihan" },
  { id: "tka-sej", label: "Sejarah", short: "SEJ", exam: "TKA", group: "Pilihan" },
  { id: "tka-matl", label: "Matematika Tingkat Lanjut", short: "MAT-L", exam: "TKA", group: "Pilihan" },
  { id: "tka-kej", label: "Mapel Keahlian SMK", short: "KEJ", exam: "TKA", group: "Pilihan" },
];

export const ALL_SUBJECTS: SubjectDef[] = [...SNBT_SUBJECTS, ...TKA_SUBJECTS];

const CUSTOM = "tka-el:";
export function customSubjectId(label: string): string {
  return `${CUSTOM}${label.trim()}`;
}

export const TOPICS: Record<string, string[]> = {
  pu: ["Silogisme", "Penalaran logis", "Analitik", "Deret & pola"],
  ppu: ["Makna kata", "Ide pokok", "Inferensi", "Penalaran kontekstual"],
  pbm: ["Kalimat efektif", "Ejaan & tanda baca", "Paragraf", "Kata hubung"],
  pk: ["Aritmetika", "Aljabar", "Geometri", "Statistika & peluang"],
  "lit-id": ["Teks informasi", "Teks sastra", "Argumen & simpulan"],
  "lit-en": ["Main idea", "Inference", "Vocabulary in context", "Detail"],
  pm: ["Fungsi", "Aljabar kontekstual", "Statistika", "Geometri", "Peluang"],
  "tka-mat": ["Aljabar", "Barisan & deret", "Logaritma & eksponen", "Geometri", "Statistika"],
  "tka-bid": ["Teks", "Kebahasaan", "Kosakata", "Majas"],
  "tka-big": ["Grammar", "Vocabulary", "Reading"],
};
export function topicsFor(id: string): string[] {
  return TOPICS[id] ?? ["Umum"];
}

export function subjectLabel(id: string): string {
  if (id.startsWith(CUSTOM)) return id.slice(CUSTOM.length);
  if (id === "umum") return "Umum";
  return ALL_SUBJECTS.find((s) => s.id === id)?.label ?? id;
}
export function subjectShort(id: string): string {
  if (id.startsWith(CUSTOM)) return id.slice(CUSTOM.length).toUpperCase().slice(0, 6);
  if (id === "umum") return "UMUM";
  return ALL_SUBJECTS.find((s) => s.id === id)?.short ?? id.toUpperCase().slice(0, 6);
}

export function subjectsFor(exams: ExamKind[]): SubjectDef[] {
  return ALL_SUBJECTS.filter((s) => exams.includes(s.exam));
}

export const PTN_OPTIONS = ["ITS", "UGM", "UNS", "UI", "ITB", "Undip", "Unair", "Telkom University", "Lainnya"];

export const DAILY_PRESETS = [30, 60, 90, 120];

export const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
export const WEEKDAYS_LONG = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

export const TKA_ELECTIVE_IDS = TKA_SUBJECTS.filter((s) => s.group === "Pilihan").map((s) => s.id);
export const SMK_PROGRAMS = ["PPLG / RPL", "TJKT / TKJ", "DKV", "Akuntansi", "Bisnis Digital", "Teknik Mesin", "Teknik Elektronika", "Lainnya"];
export const OBSTACLES = ["Waktu habis sebelum selesai", "Konsep belum paham", "Panik atau gugup", "Tidak konsisten", "Susah mulai", "Cepat lupa", "Salah hitung / kurang teliti"];
export const RESOURCES = ["Ruangguru", "Zenius", "Pahamify", "Quipper", "YouTube", "Buku / kumpulan soal", "Bimbel / les", "Materi sekolah", "AI (ChatGPT, Gemini)"];
export const BUSY_OPTIONS = ["Sekolah penuh (pagi-siang)", "Les / bimbel", "Ekskul / organisasi", "PKL / kerja", "Tugas rumah / keluarga"];
export const FREE_SLOTS = ["Pagi", "Siang", "Sore", "Malam"];
export const LEVEL_LABEL = ["", "Belum paham", "Masih goyah", "Cukup", "Baik", "Sangat kuat"];
