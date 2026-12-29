/**
 * lib/synapse/types.ts — tipe data fitur baru (profil, sesi fokus, kartu, jadwal).
 * Semua disimpan per akun lewat lib/repo.ts.
 */
export type ExamKind = "TKA" | "SNBT";
export type Track = "saintek" | "soshum" | "campuran";
export type SchoolKind = "SMA" | "SMK" | "MA";
export type PeakTime = "pagi" | "siang" | "malam";

export interface Profile {
  id: "main";
  exams: ExamKind[];
  school: SchoolKind;
  track: Track;
  targets: string[]; // PTN tujuan
  major: string; // jurusan impian (teks bebas)
  subjects: string[]; // id mapel yang difokuskan
  weak: string[]; // id mapel paling lemah
  dailyMinutes: number; // target belajar per hari
  peakTime: PeakTime;
  examDate?: string; // YYYY-MM-DD
  reminders: boolean;
  onboardedAt: string;
  // --- v3 (opsional agar profil lama tetap valid) ---
  levels?: Record<string, number>; // id mapel -> 1..5 (kemampuan sekarang)
  targetAccuracy?: Record<string, number>; // id mapel -> target % benar
  lastTryout?: { date?: string; total?: string; note?: string };
  targetTotal?: string; // target skor total (teks bebas)
  prodi?: { ptn: string; p1: string; p2: string }[]; // pilihan 1 & 2 per PTN
  smkProgram?: string;
  electives?: string[]; // 2 mapel pilihan TKA (id)
  obstacles?: string[];
  resources?: string[];
  busy?: string[];
  freeSlots?: string[];
}

export interface StudySession {
  id: string;
  day: string; // YYYY-MM-DD (lokal)
  startedAt: string; // ISO
  minutes: number;
  subject: string; // id mapel atau "umum"
  mode: "fokus" | "bebas" | "sprint" | "persoal";
  questions?: { done: number; correct: number; target: number };
}

export interface Card {
  id: string;
  front: string;
  back: string;
  subject: string;
  createdAt: string;
  due: string; // YYYY-MM-DD
  interval: number; // hari
  ease: number; // faktor kemudahan (>= 1.3)
  reps: number;
  lapses: number;
}

export interface ScheduleItem {
  id: string;
  weekday: number; // 0 = Senin ... 6 = Minggu
  start: string; // HH:MM
  end: string; // HH:MM
  title: string;
  subject: string;
}

// ---------------------------------------------------------------------------
// Bank soal
// ---------------------------------------------------------------------------
export type QuestionSource = "contoh" | "ai" | "impor" | "manual";

interface QuestionBase {
  id: string;
  subject: string; // id mapel
  topic: string;
  stem: string;
  passage?: string;
  explanation: string;
  difficulty: 1 | 2 | 3;
  source: QuestionSource;
  createdAt: string;
  needsReview?: boolean; // kunci jawaban ditentukan AI, perlu dicek
}

export type Question = QuestionBase &
  (
    | { kind: "pg"; options: string[]; answer: number } // pilihan ganda
    | { kind: "pgk"; options: string[]; answer: number[] } // pilihan ganda kompleks
    | { kind: "isian"; answer: string[] } // isian singkat (beberapa bentuk jawaban diterima)
    | { kind: "bs"; options: string[]; answer: boolean[] } // benar/salah per pernyataan
  );

export type UserAnswer = number | number[] | string | boolean[] | null;

export interface Attempt {
  id: string;
  qid: string;
  subject: string;
  topic: string;
  correct: boolean;
  ms: number;
  at: string; // ISO
  day: string; // YYYY-MM-DD
  mode: string;
}
