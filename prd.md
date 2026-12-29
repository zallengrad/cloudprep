# Product Requirements Document (PRD)

## Aplikasi Latihan & Simulasi Ujian AWS Certified Cloud Practitioner (CLF-C02)

**Versi Dokumen:** 1.0\
**Status:** Siap Pengembangan (MVP)\
**Target Ujian:** AWS Certified Cloud Practitioner (CLF-C02)

---

## 1. Ringkasan Eksekutif

### 1.1 Latar Belakang & Tujuan

Banyak calon peserta ujian sertifikasi AWS di Indonesia mengalami dua kendala utama: soal ujian resmi berbahasa Inggris penuh, sementara pemahaman konsep mendalam dan alasan *mengapa opsi lain salah* jauh lebih cepat diserap dalam bahasa Indonesia.

Aplikasi ini dibangun sebagai platform latihan dan simulasi ujian berbasis web yang menyajikan **soal berbahasa Inggris (sesuai standar ujian asli)** dipadukan dengan **pembahasan umum, alasan per opsi (*why*), dan *Exam Alert* berbahasa Indonesia**, dilengkapi simulasi berbobot resmi dan sistem pengulangan terjadwal (*spaced repetition*).

### 1.2 Target Pengguna

* Mahasiswa, *fresh graduate*, developer, atau profesional IT di Indonesia yang sedang mempersiapkan ujian **AWS CLF-C02**.
* Pengguna yang ingin melatih penguasaan per layanan AWS (misalnya khusus `S3`, `IAM`, `EC2`) maupun menguji kesiapan penuh lewat simulasi 65 soal berwaktu.

### 1.3 Nilai Utama (Core Value Proposition)

1. **Pembahasan Dua Level & Multibahasa:** Soal dalam bahasa Inggris, pembahasan umum dan alasan salah/benar per opsi dalam bahasa Indonesia.
2. **Simulasi Realistis:** 65 soal acak sesuai bobot domain resmi CLF-C02 (24% / 30% / 34% / 12%) dengan timer 90 menit dan skoring ketat (tanpa nilai parsial untuk soal *Select TWO*).
3. **Belajar Adaptif:** Pelacakan riwayat jawaban otomatis untuk fitur *"Ulangi Soal Lemah"* (*spaced repetition*).
4. **Konten Terkelola dengan Git:** Bank soal ditulis dalam format JSON yang tervalidasi, mudah di-review, dan mendukung *versioning* saat layanan AWS berubah.

---

## 2. Tech Stack & Arsitektur Teknis

| Lapisan | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js (App Router) + TypeScript** | Mendukung Server Components dan Route Handlers untuk menjaga kunci jawaban (`is_correct`) tetap aman di sisi server. |
| **Database** | **Supabase (PostgreSQL)** | Mendukung penuh fitur Postgres di skema: `UUID[]`, `TIMESTAMPTZ`, `CHECK`, dan *Full-Text Search* (`tsvector` + GIN). |
| **ORM & Migrasi** | **Drizzle ORM** | Dekat dengan SQL asli, mendukung *generated column* `tsvector`, `UNION ALL`, dan ringan di Vercel Serverless. |
| **Autentikasi** | **Supabase Auth** | Terintegrasi dengan DB; disinkronkan ke tabel `public.app_user` menggunakan PostgreSQL Trigger. |
| **UI & Styling** | **Tailwind CSS + `shadcn/ui`** | Cepat, konsisten, aksesibel, dan mudah dikustomisasi untuk elemen kuis (*Radio*, *Checkbox*, *Dialog*, *Badge*). |
| **Visualisasi Data** | **Recharts** | Menampilkan grafik skor per 4 Domain CLF-C02 dan performa per tag layanan. |
| **State & Fetching** | **Zustand (`persist`) + TanStack Query** | Zustand menjaga progres sementara di browser agar tahan *refresh*; TanStack Query mengelola sinkronisasi API. |
| **Validasi & Seeding** | **Zod + `tsx`** | Validasi ketat format JSON bank soal saat *seeding* sekaligus validasi payload API. |
| **Deployment** | **Vercel + Supabase** | Skalabel, integrasi CI/CD langsung dengan Git, hemat biaya di tahap awal. |

### Konfigurasi Krusial Drizzle + Supabase

1. **Koneksi Terpisah:**
   * `DATABASE_URL` (Transaction Pooler, port `6543`) untuk runtime Next.js di Vercel, wajib menggunakan opsi `{ prepare: false }` pada driver `postgres.js`.
   * `DIRECT_URL` (Direct/Session Pooler, port `5432`) khusus untuk `drizzle-kit` migrasi dan script *seeding*.
2. **Sinkronisasi Auth:** Trigger `AFTER INSERT ON auth.users` otomatis menyisipkan `id` dan `email` ke `public.app_user`.
3. **Keamanan RLS:** Aktifkan Row Level Security (RLS) di seluruh tabel publik tanpa policy `SELECT` untuk role `anon`. Semua pembacaan data dilakukan lewat Drizzle di sisi server Next.js.

---

## 3. Spesifikasi Fitur & Alur Pengguna (Functional Requirements)

### 3.1 Autentikasi & Profil

* Pengguna dapat mendaftar/masuk menggunakan **Email & Password** atau **Google OAuth** via Supabase Auth.
* Halaman publik hanya menampilkan *landing page*; untuk memulai sesi latihan/simulasi, pengguna harus login agar riwayat `attempt` dan `user_question_stat` tersimpan.

### 3.2 Dashboard & Analitik

* **Ringkasan Kesiapan:** Skor rata-rata simulasi terakhir, total soal dikerjakan, dan status kelulusan (*passing score* referensi: 70%).
* **Grafik 4 Domain CLF-C02:** Bar/Radar chart menunjukkan persentase akurasi pada:
  1. *Cloud Concepts* (24%)
  2. *Security and Compliance* (30%)
  3. *Cloud Technology and Services* (34%)
  4. *Billing, Pricing, and Support* (12%)
* **Antrean Review:** Kartu khusus menampilkan jumlah soal yang jatuh tempo hari ini (`next_review_at <= now()`) untuk langsung masuk ke mode *Review Wrong*.
* **Topik Terlemah:** Daftar 5 tag layanan (misal: `IAM`, `VPC`, `Pricing`) dengan rasio kesalahan tertinggi.

### 3.3 Mode 1: Latihan (`practice`)

* **Filter Sesi:** Pengguna dapat memilih kombinasi:
  * Domain (Semua atau 1–4)
  * Tag layanan/topik (misal: `s3`, `shared-responsibility`)
  * Tingkat kesulitan (`1` Mudah, `2` Sedang, `3` Sulit)
  * Jumlah soal (10, 20, atau 30 soal)
* **Mekanisme:**
  * Opsi diacak di sisi aplikasi (urutan asli `position` tetap disimpan di DB).
  * Pengguna memilih jawaban (Radio untuk `single`, Checkbox dengan batas pilihan `correct_count` untuk `multiple`) lalu klik **Periksa Jawaban**.
  * **Umpan Balik Instan:** Setelah submit ke server, server mengembalikan `is_correct`, pembahasan umum (`explanation`), *Exam Alert* (`exam_tip`), alasan per opsi (`why` berwarna hijau untuk benar dan merah untuk salah), serta tautan dokumentasi resmi AWS (`reference`).

### 3.4 Mode 2: Simulasi Ujian (`exam`)

* **Komposisi Soal:** 65 soal acak berstatus `published` dengan distribusi ketat sesuai bobot domain:
  * Domain 1: 16 soal | Domain 2: 19 soal | Domain 3: 22 soal | Domain 4: 8 soal.
* **Timer Anti-Curang (90 Menit):**
  * `started_at` dicatat di server saat sesi dibuat.
  * Timer di UI menghitung mundur berdasarkan `started_at + 90 menit - waktu_server`.
  * Jika waktu habis, sesi otomatis diselesaikan. Server menolak submit jawaban jika melewati batas toleransi (+60 detik untuk latensi jaringan).
* **Fitur Navigasi Ujian:**
  * **Flag Question:** Menandai soal yang ragu-ragu untuk ditinjau ulang.
  * **Question Navigator Grid:** Panel nomor 1–65 dengan indikator warna (*Belum dijawab*, *Sudah dijawab*, *Ditandai/Flagged*, *Aktif*).
  * Tidak ada pembahasan selama ujian berlangsung; kunci jawaban (`is_correct`) **tidak dikirim** ke browser hingga sesi selesai.
* **Skoring & Review Pasca-Ujian:**
  * Soal `multiple` (Select TWO) hanya dianggap benar jika himpunan `selected_option_ids` sama persis dengan himpunan kunci (tanpa nilai parsial).
  * Setelah klik **Selesaikan Ujian**, tampilkan skor akhir (`score_pct`), status Lulus/Belum Lulus ($\ge 70\%$), breakdown skor per 4 domain, dan daftar seluruh 65 soal lengkap dengan pembahasannya (bisa difilter: *Semua*, *Salah*, *Ditandai*).

### 3.5 Mode 3: Ulangi Soal Lemah (`review-wrong`)

* Mengambil soal dari `user_question_stat` di mana `times_wrong > 0` dan `next_review_at <= now()`.
* **Algoritma Spaced Repetition Sederhana (MVP):**
  * Setiap kali jawaban **salah**: `times_wrong + 1`, `next_review_at = now() + 1 hari`.
  * Setiap kali jawaban **benar**: interval digeser bertingkat (`+3 hari` → `+7 hari` → `+14 hari` → `+30 hari`).

### 3.6 Pencarian Bank Soal (Full-Text Search)

* Kolom pencarian menggunakan `tsvector` (dengan `websearch_to_tsquery` dan GIN index) pada `question_text` (`stem` bobot A, `explanation` bobot B).
* Pengguna dapat mencari kata kunci seperti `"root user MFA"` atau `"S3 Glacier"` dan langsung membaca atau melatih soal terkait.

### 3.7 Alur Konten & Seeding (Admin/Developer)

* Bank soal disimpan di repositori Git (`/data/questions/*.json`).
* Script CLI `npm run seed` menggunakan **Zod** untuk memvalidasi struktur JSON (memastikan `type: "multiple"` memiliki tepat 2 opsi `correct: true`, teks `en` wajib ada, dsb.) lalu melakukan *upsert* ke PostgreSQL dalam transaksi Drizzle.
* Perubahan materi AWS dikelola dengan menaikkan `version` pada tabel `question` atau mengubah `status` menjadi `outdated`.

---

## 4. Arsitektur Data & Kontrak API

### 4.1 Ringkasan Tabel Database

Mengacu pada skema PostgreSQL yang telah dirancang:

* **Inti Konten:** `domain`, `tag`, `question`, `question_tag`, `question_text` (termasuk generated column `search_vector`), `option`, `option_text`, `reference`.
* **Aplikasi & Progres:** `app_user`, `quiz_session`, `attempt`, `user_question_stat`.

### 4.2 Kontrak API (Next.js Route Handlers)

| Method & Endpoint | Deskripsi | Catatan Keamanan |
| :--- | :--- | :--- |
| `POST /api/sessions` | Membuat sesi baru (`practice`, `exam`, atau `review-wrong`) dan mengembalikan daftar soal + opsi acak. | **Wajib** membuang kolom `is_correct` dan `why` dari payload respons. |
| `GET /api/sessions/[id]` | Mengambil state sesi aktif (jika browser di-refresh) beserta jawaban yang sudah tersimpan. | Validasi kepemilikan `session.user_id === currentUser.id`. |
| `POST /api/sessions/[id]/attempt` | Menyimpan jawaban satu soal (`selected_option_ids`, `time_spent_sec`, `flagged`). | Di mode `practice`: langsung kembalikan `is_correct` + pembahasan. Di mode `exam`: hanya kembalikan status `{ saved: true }`. |
| `POST /api/sessions/[id]/finish` | Mengunci sesi (`finished_at = now()`), menghitung `score_pct`, memperbarui `user_question_stat`. | Validasi batas waktu untuk mode `exam`. Mengembalikan hasil lengkap + pembahasan semua soal. |
| `GET /api/questions/search?q=...` | Pencarian *full-text* berbasis `tsvector` + filter tag/domain. | Limit 20 hasil per halaman, sanitasi query otomatis via `websearch_to_tsquery`. |

---

## 5. Panduan Styling & Design System (UI/UX)

### 5.1 Arah Visual (Aesthetic Direction)

* **Konsep:** *"Clean Study Workspace"* — perpaduan antara ketenangan aplikasi baca/catatan modern (seperti Linear/Notion) dengan aksen identitas teknis khas AWS.
* **Prinsip Utama:**
  * **Minim Distraksi saat Ujian:** Tidak ada sidebar yang ramai atau animasi berlebihan saat mengerjakan soal.
  * **Nyaman Dibaca Lama:** Kontras lembut (hindari hitam pekat `#000000` di atas putih pekat `#FFFFFF`) untuk mencegah kelelahan mata saat membaca 65 soal beruntun.
  * **Dukungan Light & Dark Mode:** Default mengikuti sistem, dengan tombol *toggle* cepat di navbar.

### 5.2 Palet Warna (Tailwind CSS Tokens)

| Peran Warna | Light Mode | Dark Mode | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Background Utama** | `slate-50` (`#F8FAFC`) | `slate-950` (`#020617`) | Latar belakang halaman. |
| **Surface / Card** | `white` (`#FFFFFF`) | `slate-900` (`#0F172A`) | Kartu soal, panel navigasi, modal. |
| **Border** | `slate-200` (`#E2E8F0`) | `slate-800` (`#1E293B`) | Garis pemisah kartu dan opsi jawaban. |
| **Teks Utama** | `slate-900` (`#0F172A`) | `slate-50` (`#F8FAFC`) | Teks soal (*stem*), judul. |
| **Teks Sekunder** | `slate-600` (`#475569`) | `slate-400` (`#94A3B8`) | Metadata, kode soal, label domain. |
| **Primary / Brand (AWS Accent)** | `amber-600` (`#D97706`) | `amber-500` (`#F59E0B`) | Tombol CTA utama, indikator soal aktif, *highlight* penting. |
| **Benar (Success)** | `emerald-600` / bg `emerald-50` | `emerald-400` / bg `emerald-950/40` | Opsi benar, badge skor lulus. |
| **Salah (Error)** | `rose-600` / bg `rose-50` | `rose-400` / bg `rose-950/40` | Opsi salah, peringatan waktu habis. |
| **Ditandai / Exam Alert** | `amber-500` / bg `amber-50` | `amber-400` / bg `amber-950/30` | Ikon bendera (*flag*), kotak *Exam Alert*. |

### 5.3 Tipografi

* **Font Utama (UI & Soal):** `Inter` atau `Plus Jakarta Sans` (via `next/font/google`).
  * Teks Soal (*Stem*): `text-base md:text-lg leading-relaxed font-medium` (16–18px, jarak baris lega `1.65`).
  * Teks Opsi: `text-sm md:text-base leading-normal`.
* **Font Monospace:** `JetBrains Mono` untuk:
  * Timer ujian (`01:24:35`) dengan kelas `tabular-nums` agar angka tidak bergeser saat detik berubah.
  * Kode soal (`PT4-006`), nama layanan/ARN, atau potongan konfigurasi JSON/IAM Policy di dalam soal.

### 5.4 Tata Letak Antarmuka Ujian (Exam & Practice Layout)

1. **Top Sticky Bar (Tinggi `64px`):**
   * Kiri: Judul mode & indikator nomor (`Soal 14 dari 65`) + *Progress Bar* tipis di tepi bawah header.
   * Tengah/Kanan: Timer (`tabular-nums`, berubah warna menjadi `rose-600` saat sisa `< 10 menit`), tombol **Tandai Soal (Flag)**, dan tombol **Selesaikan Sesi**.
2. **Area Baca Utama (`max-w-3xl mx-auto`):**
   * Baris metadata kecil di atas soal: Badge Domain, Kode Soal (`PT4-006`), dan instruksi tebal jika `type === 'multiple'` (contoh: **Select TWO** dalam badge `amber`).
   * Kartu Soal (*Stem*) dengan padding lega (`p-6 md:p-8`).
   * **Daftar Opsi Jawaban:** Setiap opsi berbentuk *clickable card* penuh (bukan hanya lingkaran radio kecil) dengan huruf label (`A`, `B`, `C`, `D`, `E`) di kiri.
     * *State Default:* Border `slate-200`, hover `bg-slate-50`.
     * *State Dipilih:* Border `amber-500` (2px), background `amber-50/50`.
3. **Panel Pembahasan (Tampil di mode Practice / Review):**
   * **Kotak Pembahasan Umum:** Latar `slate-50` dengan badge bahasa `ID` / `EN` (jika tersedia).
   * **Kotak Exam Alert (`exam_tip`):** Callout khusus dengan ikon lampu/peringatan beraksen `amber` untuk trik hafalan cepat.
   * **Breakdown Per Opsi (`why`):** Teks penjelasan singkat langsung muncul di bawah masing-masing kartu opsi, sehingga pengguna tidak perlu bolak-balik mata antara opsi dan pembahasan.
   * **Referensi:** Daftar tautan dokumentasi AWS dengan ikon *external link*.
4. **Navigator Soal (Desktop: Sidebar Kanan `w-72` / Mobile: Bottom Sheet Drawer):**
   * Grid 5 kolom berisi kotak nomor `1`–`65`.
   * Legenda warna jelas: Putih (Belum), Slate/Biru (Terjawab), Titik Amber di pojok (Ditandai).

### 5.5 Pemetaan Komponen `shadcn/ui`

* `Card`, `Badge`, `Button`, `Progress` — Struktur dasar halaman & kuis.
* `RadioGroup` & `Checkbox` — Input jawaban soal `single` dan `multiple`.
* `Dialog` / `AlertDialog` — Konfirmasi sebelum mengakhiri simulasi ujian (menampilkan jumlah soal yang belum dijawab/masih ditandai).
* `Sheet` — Panel Navigator Soal pada tampilan mobile.
* `Tabs` — Filter hasil review (*Semua*, *Salah*, *Ditandai*) dan switch bahasa pembahasan.
* `Command` (`cmdk`) — Dialog pencarian cepat soal (`Ctrl+K` / `Cmd+K`) terhubung ke *Full-Text Search*.

---

## 6. Kriteria Keberhasilan & Non-Functional Requirements

* **Keamanan Kunci Jawaban:** 0% kebocoran `is_correct` di *Network Inspector* sebelum soal disubmit (mode `practice`) atau sesi selesai (mode `exam`).
* **Ketahanan Sesi:** Jika pengguna melakukan *refresh* browser di tengah simulasi 65 soal, seluruh jawaban yang sudah dipilih dan sisa waktu tetap utuh.
* **Performa:** Waktu respons API submit jawaban $< 250\text{ ms}$; pencarian *full-text* $< 300\text{ ms}$.
* **Responsivitas:** 100% fungsional di layar Desktop (`>= 1024px`) maupun Mobile (`375px` ke atas).

---

## 7. Roadmap Pengembangan

### Fase 1: Fondasi & MVP (Minggu 1–2)

* Inisialisasi proyek Next.js + Tailwind + `shadcn/ui` + Drizzle ORM + Supabase.
* Implementasi skema Drizzle (`schema.ts`), migrasi, RLS, dan SQL Trigger `auth.users` → `app_user`.
* Pembuatan script *seeding* JSON soal dengan validasi Zod.
* Autentikasi (Login/Register) dan **Mode Latihan (`practice`)** lengkap dengan pembahasan 2 level.

### Fase 2: Simulasi Ujian & Adaptif (Minggu 3–4)

* Implementasi **Mode Simulasi Ujian (`exam`)** 65 soal berbobot domain + timer server-validated + Navigator Grid + Flag.
* Implementasi skoring ketat (`Select TWO`) dan halaman Review Pasca-Ujian.
* Pembaruan otomatis `user_question_stat` dan **Mode Ulangi Soal Lemah (`review-wrong`)**.

### Fase 3: Analitik, Pencarian & Polish (Minggu 5)

* Dashboard analitik dengan grafik Recharts (skor per 4 Domain & tag terlemah).
* Fitur *Full-Text Search* (`tsvector`) dengan shortcut `Cmd+K`.
* Penyempurnaan Dark Mode, responsivitas mobile, dan deployment produksi ke Vercel.