# CloudPrep CLF-C02 — Aplikasi Latihan & Simulasi Ujian AWS

Platform latihan dan simulasi ujian **AWS Certified Cloud Practitioner (CLF-C02)** dengan soal berbahasa Inggris standar ujian asli dan pembahasan dua level (pembahasan umum, alasan per opsi *why*, dan *Exam Alert*) berbahasa Indonesia.

## Fitur Utama

- **Mode Latihan (`practice`)**: Filter berdasarkan Domain 1–4, tag layanan AWS (`S3`, `IAM`, `EC2`, `VPC`, dll.), tingkat kesulitan (`1`–`3`), dan jumlah soal (`10`/`20`/`30`) dengan umpan balik instan.
- **Mode Simulasi Ujian (`exam`)**: 65 soal acak sesuai bobot resmi CLF-C02 (`16` / `19` / `22` / `8`), timer 90 menit tervalidasi server, Flag soal, Navigator Grid `1–65`, skoring ketat tanpa nilai parsial untuk soal *Select TWO*, dan review pasca-ujian.
- **Mode Ulangi Soal Lemah (`review-wrong`)**: Sistem *spaced repetition* otomatis (`+1 hari` saat salah; `+3` → `+7` → `+14` → `+30 hari` saat benar).
- **Dashboard Analitik**: Grafik Recharts akurasi 4 Domain CLF-C02, 5 topik terlemah, status kesiapan (`>= 70%`), dan antrean review harian.
- **Full-Text Search (`⌘K` / `Ctrl+K`)**: Pencarian cepat berbasis PostgreSQL `tsvector` + GIN index.

## Panduan Setup & Menjalankan Lokal

1. **Salin file environment**
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL` (Transaction Pooler port `6543`), dan `DIRECT_URL` (Direct/Session Pooler port `5432`) dari dashboard Supabase Anda.

2. **Push skema database Drizzle**
   ```bash
   npm run db:push
   ```

3. **Jalankan SQL Trigger Auth & RLS di Supabase SQL Editor**
   Salin dan jalankan isi file `supabase/setup.sql` di Supabase SQL Editor untuk mengaktifkan:
   - Trigger otomatis `auth.users` → `public.app_user`
   - Row Level Security (RLS) pada seluruh tabel publik

4. **Seed 65 soal bank soal CLF-C02 (tervalidasi Zod)**
   ```bash
   npm run seed
   ```

5. **Jalankan development server**
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).
