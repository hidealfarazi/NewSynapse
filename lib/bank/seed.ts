/**
 * lib/bank/seed.ts — soal contoh buatan sendiri (bukan salinan soal resmi), 6 per subtes.
 * Ikut ter-deploy bersama kode; tidak disalin ke Firestore. ID tetap agar riwayat tidak hilang.
 * Tambahan soal: lewat tab Tambah di /soal (AI, impor, manual).
 */
import type { Question } from "@/lib/synapse/types";

const AT = "2026-12-20T00:00:00.000Z";
type D = 1 | 2 | 3;

const pg = (id: string, subject: string, topic: string, d: D, stem: string, options: string[], answer: number, explanation: string, passage?: string): Question => ({
  id: `seed-${id}`, subject, topic, difficulty: d, stem, options, answer, explanation, passage, kind: "pg", source: "contoh", createdAt: AT,
});
const pgk = (id: string, subject: string, topic: string, d: D, stem: string, options: string[], answer: number[], explanation: string): Question => ({
  id: `seed-${id}`, subject, topic, difficulty: d, stem, options, answer, explanation, kind: "pgk", source: "contoh", createdAt: AT,
});
const isi = (id: string, subject: string, topic: string, d: D, stem: string, answer: string[], explanation: string, passage?: string): Question => ({
  id: `seed-${id}`, subject, topic, difficulty: d, stem, answer, explanation, passage, kind: "isian", source: "contoh", createdAt: AT,
});
const bs = (id: string, subject: string, topic: string, d: D, stem: string, options: string[], answer: boolean[], explanation: string, passage?: string): Question => ({
  id: `seed-${id}`, subject, topic, difficulty: d, stem, options, answer, explanation, passage, kind: "bs", source: "contoh", createdAt: AT,
});

const P_DIGITAL =
  "Tingkat literasi digital remaja sering diukur dari kemampuan menyaring informasi, bukan sekadar menggunakan gawai. Survei di sebuah kota menunjukkan 9 dari 10 remaja memiliki ponsel pintar, tetapi hanya 3 dari 10 yang rutin memeriksa sumber berita sebelum membagikannya.";
const P_JATI =
  "Pak Darto menanam pohon jati di lahan kosong dekat sungai. Tetangganya menertawakan, \"Jati baru dapat ditebang puluhan tahun lagi.\" Pak Darto tersenyum dan menjawab, \"Justru karena itu aku menanamnya hari ini.\"";
const P_GARDEN =
  "Urban gardens have grown in popularity in many cities. Residents turn rooftops and empty lots into small farms, which supply fresh vegetables, reduce food transport distance, and bring neighbors together. However, critics point out that these gardens rarely produce enough food to replace conventional farming.";
const P_MAYA =
  "Maya had planned to study all evening, but her phone buzzed every few minutes. After noticing that she had read the same page three times, she placed the phone in a drawer in another room. Within an hour, she finished the whole chapter.";

export const SEED_QUESTIONS: Question[] = [
  // ---------------- Penalaran Umum ----------------
  pg("pu-1", "pu", "Silogisme", 2, "Semua mahasiswa teknik mengerti kalkulus. Sebagian mahasiswa teknik adalah anggota klub robotik. Kesimpulan yang pasti benar adalah ...",
    ["Semua anggota klub robotik mengerti kalkulus.", "Sebagian anggota klub robotik mengerti kalkulus.", "Semua yang mengerti kalkulus adalah mahasiswa teknik.", "Sebagian mahasiswa teknik tidak mengerti kalkulus.", "Tidak ada anggota klub robotik yang mengerti kalkulus."], 1,
    "Anggota klub robotik yang berstatus mahasiswa teknik (ada sebagian) pasti mengerti kalkulus, jadi \"sebagian anggota klub robotik mengerti kalkulus\" pasti benar. Opsi A belum pasti karena tidak semua anggota klub adalah mahasiswa teknik."),
  isi("pu-2", "pu", "Deret & pola", 1, "Perhatikan deret 3, 6, 12, 24, ... Berapakah suku ke-6?", ["96"], "Setiap suku dikali 2: 3, 6, 12, 24, 48, 96."),
  pg("pu-3", "pu", "Analitik", 2, "Empat orang P, Q, R, S mengantre. P berada di depan Q. R tepat di belakang Q. S tidak berada di paling belakang. Siapa yang berada di paling belakang?",
    ["P", "Q", "R", "S", "Tidak dapat ditentukan"], 2,
    "Karena R tepat di belakang Q dan P di depan Q, urutan yang mungkin hanya S-P-Q-R atau P-S-Q-R (P-Q-R-S gugur karena S tidak boleh terakhir). Pada keduanya R paling belakang."),
  pg("pu-4", "pu", "Silogisme", 2, "Semua A adalah B, dan tidak ada B yang merupakan C. Kesimpulan yang benar adalah ...",
    ["Semua A adalah C.", "Sebagian A adalah C.", "Tidak ada A yang merupakan C.", "Semua C adalah A.", "Sebagian C bukan B tetapi A."], 2,
    "A termasuk dalam B, sedangkan B dan C tidak beririsan. Maka A dan C juga tidak beririsan."),
  pgk("pu-5", "pu", "Penalaran logis", 3, "Premis: \"Jika hujan, maka jalan basah.\" Diketahui jalan tidak basah. Pilih semua kesimpulan yang valid.",
    ["Tidak hujan.", "Tidak mungkin sedang hujan.", "Jalan basah karena sebab lain.", "Jika tidak hujan, maka jalan tidak basah."], [0, 1],
    "Kontraposisi: jika jalan tidak basah, maka tidak hujan (modus tollens). Opsi D adalah invers dan tidak otomatis benar."),
  bs("pu-6", "pu", "Silogisme", 2, "Premis: semua kucing adalah hewan; sebagian hewan berbulu. Tentukan benar atau salah tiap pernyataan.",
    ["Semua kucing adalah hewan.", "Sebagian kucing pasti berbulu.", "Semua hewan adalah kucing."], [true, false, false],
    "Pernyataan 1 adalah premis. Pernyataan 2 belum pasti karena hewan berbulu belum tentu kucing. Pernyataan 3 membalik premis sehingga salah."),

  // ---------------- Pengetahuan & Pemahaman Umum ----------------
  pg("ppu-1", "ppu", "Makna kata", 1, "Kata \"ambigu\" pada kalimat \"Pernyataan menteri itu ambigu sehingga menimbulkan banyak tafsir\" bermakna ...",
    ["bermakna ganda", "jelas dan tegas", "penuh kebohongan", "terlalu panjang", "tidak masuk akal"], 0, "Ambigu berarti dapat ditafsirkan lebih dari satu cara, sesuai dengan \"banyak tafsir\"."),
  pg("ppu-2", "ppu", "Ide pokok", 2, "Kebiasaan membaca sebelum tidur terbukti memperbaiki kualitas tidur. Membaca menurunkan ketegangan otot dan mengalihkan pikiran dari kecemasan. Namun, layar ponsel memancarkan cahaya biru yang menunda produksi melatonin. Karena itu, buku cetak lebih dianjurkan daripada gawai.\n\nIde pokok paragraf tersebut adalah ...",
    ["Cahaya biru merusak mata.", "Membaca membuat otot tegang.", "Buku cetak lebih baik daripada layar ponsel untuk dibaca sebelum tidur.", "Melatonin diproduksi saat siang.", "Gawai tidak boleh dipakai sama sekali."], 2, "Kalimat terakhir menyimpulkan gagasan utamanya: buku cetak lebih dianjurkan daripada gawai sebelum tidur."),
  pg("ppu-3", "ppu", "Makna kata", 2, "Antonim kata \"kontradiktif\" adalah ...", ["selaras", "bertentangan", "terpisah", "berlawanan arah", "janggal"], 0, "Kontradiktif berarti bertentangan; lawan katanya selaras atau sejalan."),
  pg("ppu-4", "ppu", "Penalaran kontekstual", 2, "Harga cabai naik 40% setelah gagal panen di sentra produksi. Penjelasan yang paling kuat untuk kenaikan itu adalah ...",
    ["Pasokan cabai di pasar menurun sementara permintaan tetap.", "Konsumen mulai menyukai makanan pedas.", "Pedagang memakai timbangan baru.", "Ongkos kirim buah menurun.", "Cabai kini mudah disimpan."], 0, "Gagal panen mengurangi pasokan. Dengan permintaan tetap, harga naik."),
  pg("ppu-5", "ppu", "Inferensi", 3, "Sebuah kota membangun jalur sepeda sepanjang 30 km. Dalam setahun, jumlah pesepeda harian naik dari 2.000 menjadi 6.500, sedangkan kecelakaan sepeda turun 12%.\n\nPernyataan yang paling dapat disimpulkan dari data tersebut adalah ...",
    ["Jalur sepeda menurunkan polusi kota.", "Pembangunan jalur sepeda berjalan seiring naiknya pesepeda dan turunnya kecelakaan.", "Semua warga kota beralih ke sepeda.", "Kecelakaan kendaraan lain turun 12%.", "Jalur sepeda membuat kota lebih kaya."], 1, "Hanya opsi B yang terdukung data. Opsi lain menambahkan klaim yang tidak ada di teks."),
  isi("ppu-6", "ppu", "Makna kata", 2, "Tuliskan satu sinonim dari kata \"eksplisit\" (satu kata).", ["jelas", "gamblang", "tersurat", "terang", "tegas"], "Eksplisit berarti dinyatakan secara jelas dan terang-terangan."),

  // ---------------- Pemahaman Bacaan & Menulis ----------------
  pg("pbm-1", "pbm", "Kalimat efektif", 2, "Kalimat yang paling efektif adalah ...",
    ["Para hadirin-hadirin dimohon berdiri.", "Hadirin dimohon berdiri.", "Kepada para hadirin sekalian diharapkan agar supaya berdiri.", "Para hadirin sekalian dimohon untuk bisa berdiri semuanya.", "Hadirin-hadirin dimohon dapat berdiri."], 1, "Opsi B tidak mengandung pemborosan kata (pleonasme)."),
  pg("pbm-2", "pbm", "Ejaan & tanda baca", 1, "Penulisan kata baku yang tepat adalah ...", ["analisa", "analisis", "analisys", "anilisis", "analises"], 1, "Bentuk baku dalam KBBI adalah \"analisis\"."),
  pg("pbm-3", "pbm", "Ejaan & tanda baca", 2, "Kalimat dengan tanda baca yang benar adalah ...",
    ["Ayah membeli, buku pensil dan penggaris.", "Ayah membeli buku, pensil, dan penggaris.", "Ayah, membeli buku pensil, dan penggaris.", "Ayah membeli buku pensil, dan, penggaris.", "Ayah membeli buku; pensil; dan penggaris."], 1, "Rincian dipisahkan koma, dan sebelum kata \"dan\" pada rincian terakhir dipakai koma."),
  pg("pbm-4", "pbm", "Paragraf", 2, "(1) Olahraga teratur menurunkan risiko penyakit jantung. (2) Orang yang berlari tiga kali seminggu memiliki tekanan darah lebih stabil. (3) Berenang juga memperkuat otot jantung. (4) Karena itu, olahraga sebaiknya menjadi kebiasaan.\n\nKalimat utama paragraf tersebut adalah kalimat ...",
    ["(1)", "(2)", "(3)", "(4)", "(2) dan (3)"], 0, "Kalimat (1) berisi gagasan umum yang dijelaskan kalimat lain."),
  pg("pbm-5", "pbm", "Kata hubung", 1, "Ia belajar dengan keras, ... nilainya belum membaik.", ["sehingga", "karena", "namun", "oleh karena itu", "dan"], 2, "Hubungan antara kalimat bersifat pertentangan, sehingga kata hubung yang tepat adalah \"namun\"."),
  pg("pbm-6", "pbm", "Ejaan & tanda baca", 2, "Penulisan kata depan yang benar terdapat pada kalimat ...",
    ["Ia pergi kepasar.", "Ia pergi ke pasar.", "Ia pergi kepasar-pasar.", "Ia kepasar pagi-pagi.", "Ia ke pasar-an."], 1, "\"Ke\" sebagai kata depan ditulis terpisah dari kata yang mengikutinya."),

  // ---------------- Pengetahuan Kuantitatif ----------------
  isi("pk-1", "pk", "Aritmetika", 2, "Lima pekerja menyelesaikan suatu pekerjaan dalam 12 hari. Berapa hari yang dibutuhkan 8 pekerja?", ["7,5", "7.5", "15/2"], "Beban kerja tetap: 5 x 12 = 60 hari-orang. Dengan 8 pekerja: 60 / 8 = 7,5 hari."),
  pg("pk-2", "pk", "Aritmetika", 2, "Harga barang Rp200.000 didiskon 20%, lalu mendapat diskon tambahan 10% dari harga setelah diskon pertama. Harga akhirnya adalah ...",
    ["Rp140.000", "Rp144.000", "Rp150.000", "Rp146.000", "Rp160.000"], 1, "200.000 x 0,8 = 160.000. Lalu 160.000 x 0,9 = 144.000."),
  pg("pk-3", "pk", "Aljabar", 1, "Jika 3x - 7 = 11, maka nilai 2x + 1 adalah ...", ["11", "12", "13", "14", "15"], 2, "3x = 18 sehingga x = 6. Maka 2x + 1 = 13."),
  pg("pk-4", "pk", "Statistika & peluang", 2, "Rata-rata lima bilangan adalah 12. Jika satu bilangan yaitu 20 dibuang, rata-rata empat bilangan sisanya adalah ...", ["8", "9", "10", "11", "12"], 2, "Jumlah awal = 60. Setelah 20 dibuang, jumlah = 40. Rata-rata = 40 / 4 = 10."),
  isi("pk-5", "pk", "Geometri", 2, "Keliling sebuah persegi panjang 36 cm dan panjangnya dua kali lebarnya. Berapa luasnya (cm persegi)?", ["72"], "2(2w + w) = 36 sehingga w = 6 dan p = 12. Luas = 6 x 12 = 72."),
  pg("pk-6", "pk", "Statistika & peluang", 1, "Dua dadu dilempar bersamaan. Peluang jumlah mata dadu 7 adalah ...", ["1/12", "1/9", "1/6", "5/36", "1/4"], 2, "Ada 6 pasangan (1,6), (2,5), (3,4), (4,3), (5,2), (6,1) dari 36. Peluangnya 6/36 = 1/6."),

  // ---------------- Literasi Bahasa Indonesia ----------------
  pg("lit-id-1", "lit-id", "Argumen & simpulan", 2, "Simpulan yang sesuai dengan teks adalah ...",
    ["Remaja tidak membutuhkan ponsel pintar.", "Memiliki gawai tidak otomatis berarti mampu menyaring informasi.", "Survei itu menunjukkan semua remaja menyebarkan berita palsu.", "Berita lebih baik tidak dibagikan sama sekali.", "Literasi digital hanya penting bagi orang dewasa."], 1, "Data memperlihatkan kepemilikan ponsel tinggi, tetapi kebiasaan memeriksa sumber rendah.", P_DIGITAL),
  bs("lit-id-2", "lit-id", "Teks informasi", 2, "Tentukan benar atau salah tiap pernyataan berdasarkan teks.",
    ["Mayoritas remaja di kota itu memiliki ponsel pintar.", "Sebagian besar remaja rutin memeriksa sumber berita.", "Literasi digital hanya soal menggunakan gawai."], [true, false, false], "Hanya 3 dari 10 yang rutin memeriksa sumber, dan teks menyatakan literasi digital bukan sekadar penggunaan gawai.", P_DIGITAL),
  isi("lit-id-3", "lit-id", "Teks informasi", 1, "Berapa persen remaja yang rutin memeriksa sumber berita menurut teks? (angka saja)", ["30", "30%"], "3 dari 10 sama dengan 30%.", P_DIGITAL),
  pg("lit-id-4", "lit-id", "Teks sastra", 2, "Amanat yang paling tepat dari kutipan tersebut adalah ...",
    ["Jati adalah pohon terbaik.", "Kebaikan jangka panjang perlu dimulai sekarang walau hasilnya lama.", "Tetangga harus selalu dihormati.", "Lahan kosong tidak boleh ditanami.", "Menertawakan orang itu wajar."], 1, "Jawaban Pak Darto menunjukkan bahwa lamanya hasil justru alasan untuk memulai sekarang.", P_JATI),
  pg("lit-id-5", "lit-id", "Teks sastra", 1, "Sikap Pak Darto dalam kutipan tersebut paling tepat digambarkan sebagai ...", ["pemarah", "visioner dan sabar", "sombong", "ragu-ragu", "pemalas"], 1, "Ia menanam untuk hasil jauh ke depan tanpa terpancing ejekan.", P_JATI),
  pg("lit-id-6", "lit-id", "Teks sastra", 1, "Latar tempat dalam kutipan tersebut adalah ...", ["di pasar kota", "di lahan kosong dekat sungai", "di dalam rumah Pak Darto", "di tengah hutan jati", "di sekolah desa"], 1, "Teks menyebut Pak Darto menanam jati di lahan kosong dekat sungai.", P_JATI),

  // ---------------- Literasi Bahasa Inggris ----------------
  pg("lit-en-1", "lit-en", "Main idea", 2, "What is the main idea of the passage?",
    ["Urban gardens should replace all farms.", "Urban gardens bring several benefits but have limited capacity.", "Cities are against urban gardening.", "Neighbors dislike shared gardens.", "Vegetables from cities are unhealthy."], 1, "The passage lists benefits and then notes that gardens rarely replace conventional farming.", P_GARDEN),
  pg("lit-en-2", "lit-en", "Vocabulary in context", 1, "The word \"conventional\" is closest in meaning to ...", ["traditional", "illegal", "modern", "expensive", "unusual"], 0, "\"Conventional farming\" refers to the usual, traditional way of farming.", P_GARDEN),
  bs("lit-en-3", "lit-en", "Detail", 2, "Decide whether each statement is true or false according to the passage.",
    ["Urban gardens bring neighbors together.", "Critics believe urban gardens can fully replace conventional farming.", "Urban gardens increase the distance food travels."], [true, false, false], "The passage says gardens bring neighbors together; critics say they rarely replace farming; and they reduce transport distance.", P_GARDEN),
  pg("lit-en-4", "lit-en", "Inference", 2, "What can be inferred from the passage?", ["Maya enjoys long breaks.", "Removing distractions helped Maya focus.", "Maya dislikes her phone.", "The chapter was easy.", "Maya studied all night."], 1, "She finished the chapter within an hour after putting the phone away.", P_MAYA),
  isi("lit-en-5", "lit-en", "Detail", 1, "Where did Maya place her phone? (one word)", ["drawer", "a drawer"], "The passage says she placed it in a drawer in another room.", P_MAYA),
  pg("lit-en-6", "lit-en", "Inference", 2, "Which best describes Maya's decision?", ["Impulsive", "Practical", "Careless", "Selfish", "Fearful"], 1, "She noticed a problem (rereading the same page) and took a sensible step to solve it.", P_MAYA),

  // ---------------- Penalaran Matematika ----------------
  isi("pm-1", "pm", "Fungsi", 1, "Jika f(x) = 2x + 3, maka nilai f(f(1)) adalah ...", ["13"], "f(1) = 5, lalu f(5) = 2(5) + 3 = 13."),
  pg("pm-2", "pm", "Aljabar kontekstual", 2, "Tarif taksi: Rp8.000 untuk tarif buka ditambah Rp3.500 per km. Biaya perjalanan 12 km adalah ...", ["Rp42.000", "Rp46.000", "Rp50.000", "Rp54.000", "Rp56.000"], 2, "8.000 + 3.500 x 12 = 8.000 + 42.000 = 50.000."),
  isi("pm-3", "pm", "Statistika", 2, "Tentukan median dari data 4, 9, 2, 7, 5, 12.", ["6"], "Data terurut: 2, 4, 5, 7, 9, 12. Median = (5 + 7) / 2 = 6."),
  pg("pm-4", "pm", "Aljabar kontekstual", 2, "Bilangan bulat terkecil x yang memenuhi 2x - 5 > 9 adalah ...", ["6", "7", "8", "9", "10"], 2, "2x > 14 sehingga x > 7. Bilangan bulat terkecil adalah 8."),
  pg("pm-5", "pm", "Geometri", 2, "Jarak antara titik (1, 2) dan (4, 6) adalah ...", ["3", "4", "5", "6", "7"], 2, "Selisihnya 3 dan 4. Jarak = akar(9 + 16) = 5."),
  pgk("pm-6", "pm", "Aljabar kontekstual", 3, "Pilih semua nilai x yang memenuhi x^2 - 5x + 6 = 0.", ["1", "2", "3", "6"], [1, 2], "Faktorkan: (x - 2)(x - 3) = 0 sehingga x = 2 atau x = 3."),

  // ---------------- TKA Matematika ----------------
  pg("tka-mat-1", "tka-mat", "Aljabar", 1, "Jumlah akar-akar persamaan x^2 - 7x + 12 = 0 adalah ...", ["-7", "-12", "7", "12", "19"], 2, "Jumlah akar = -b/a = 7. (Akarnya 3 dan 4.)"),
  isi("tka-mat-2", "tka-mat", "Aljabar", 1, "Gradien garis yang melalui titik (1, 3) dan (3, 11) adalah ...", ["4"], "m = (11 - 3) / (3 - 1) = 4."),
  pg("tka-mat-3", "tka-mat", "Barisan & deret", 2, "Pada barisan aritmetika diketahui U3 = 11 dan U7 = 27. Nilai U10 adalah ...", ["35", "37", "39", "41", "43"], 2, "b = (27 - 11) / 4 = 4 dan a = 11 - 2(4) = 3. U10 = 3 + 9(4) = 39."),
  pg("tka-mat-4", "tka-mat", "Logaritma & eksponen", 2, "Nilai dari 2log 8 + 2log 4 adalah ...", ["3", "4", "5", "6", "12"], 2, "2log 8 = 3 dan 2log 4 = 2. Jumlahnya 5."),
  isi("tka-mat-5", "tka-mat", "Statistika", 1, "Modus dari data 3, 5, 5, 6, 7, 5, 8 adalah ...", ["5"], "Angka 5 muncul paling sering (3 kali)."),
  pg("tka-mat-6", "tka-mat", "Logaritma & eksponen", 1, "Nilai dari 2^5 x 2^(-3) adalah ...", ["1", "2", "4", "8", "16"], 2, "Pangkat dijumlahkan: 2^(5-3) = 2^2 = 4."),

  // ---------------- TKA Bahasa Indonesia ----------------
  pg("tka-bid-1", "tka-bid", "Teks", 1, "Bagian teks eksposisi yang berisi pernyataan pendapat atau pokok persoalan disebut ...", ["tesis", "argumentasi", "penegasan ulang", "orientasi", "evaluasi"], 0, "Struktur eksposisi: tesis, argumentasi, penegasan ulang."),
  pg("tka-bid-2", "tka-bid", "Kebahasaan", 2, "Kalimat majemuk bertingkat terdapat pada ...",
    ["Ibu memasak dan ayah membaca koran.", "Karena hujan deras, pertandingan ditunda.", "Adik bermain, kakak belajar.", "Ia membeli buku dan pensil.", "Kami berangkat pagi, tetapi kereta sudah penuh."], 1, "Kalimat B terdiri atas anak kalimat (Karena hujan deras) dan induk kalimat (pertandingan ditunda)."),
  pg("tka-bid-3", "tka-bid", "Kosakata", 2, "Makna \"kambing hitam\" pada kalimat \"Ia dijadikan kambing hitam atas kegagalan tim\" adalah ...",
    ["pemimpin tim", "orang yang disalahkan padahal tidak bersalah", "orang yang paling berjasa", "anggota baru", "orang yang pergi"], 1, "Ungkapan itu berarti orang yang dijadikan sasaran kesalahan."),
  pg("tka-bid-4", "tka-bid", "Teks", 1, "Kalimat yang merupakan opini adalah ...",
    ["Jakarta adalah ibu kota Indonesia.", "Air mendidih pada suhu 100 derajat Celsius.", "Film itu sangat memukau.", "Ujian dimulai pukul 08.00.", "Sungai itu panjangnya 50 km."], 2, "Opini memuat penilaian subjektif (\"sangat memukau\"), bukan fakta yang dapat diukur."),
  pg("tka-bid-5", "tka-bid", "Majas", 2, "Majas hiperbola terdapat pada kalimat ...",
    ["Suaranya merdu seperti buluh perindu.", "Tangisnya membanjiri seisi rumah.", "Waktu adalah uang.", "Ia membanting tulang demi keluarga.", "Matahari tersenyum dari balik awan."], 1, "Tangis yang \"membanjiri seisi rumah\" melebih-lebihkan keadaan sebenarnya."),
  pg("tka-bid-6", "tka-bid", "Kosakata", 1, "Penulisan kata baku yang benar adalah ...", ["resiko", "risiko", "rizeko", "resico", "riziko"], 1, "Bentuk baku dalam KBBI adalah \"risiko\"."),

  // ---------------- TKA Bahasa Inggris ----------------
  pg("tka-big-1", "tka-big", "Grammar", 2, "If she ___ harder, she would have passed the exam.", ["studies", "studied", "had studied", "has studied", "would study"], 2, "Third conditional: if + past perfect, would have + past participle."),
  pg("tka-big-2", "tka-big", "Vocabulary", 1, "The synonym of \"abundant\" is ...", ["scarce", "plentiful", "tiny", "fragile", "ordinary"], 1, "Abundant means existing in large quantities, the same as plentiful."),
  pg("tka-big-3", "tka-big", "Grammar", 2, "By the time we arrived, the movie ___.", ["starts", "has started", "had started", "is starting", "will start"], 2, "An earlier past action before \"we arrived\" uses the past perfect."),
  pg("tka-big-4", "tka-big", "Reading", 1, "The library will extend its opening hours during exam week. It will open at 7 a.m. and close at 11 p.m. instead of 9 p.m.\n\nWhat time does the library normally close?", ["7 a.m.", "9 a.m.", "7 p.m.", "9 p.m.", "11 p.m."], 3, "The notice says 11 p.m. \"instead of 9 p.m.\", so the usual closing time is 9 p.m."),
  pg("tka-big-5", "tka-big", "Grammar", 1, "She is interested ___ photography.", ["on", "at", "in", "with", "for"], 2, "The correct collocation is \"interested in\"."),
  pg("tka-big-6", "tka-big", "Grammar", 2, "The report ___ by the team yesterday.", ["completed", "was completed", "has completed", "is completing", "completing"], 1, "Passive voice, simple past: was/were + past participle."),
];
