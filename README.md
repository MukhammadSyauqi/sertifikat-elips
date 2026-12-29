# Elips Academy — Generator Sertifikat & Transkrip Otomatis

Aplikasi web berbasis Next.js untuk membuat **sertifikat dan transkrip nilai 2 sisi siap cetak (300 DPI, `3508 × 2480 px`)** secara otomatis dari file Excel multi-worksheet (`.xlsx` / `.xls`) maupun input manual.

- **Production URL:** https://sertifikat-elips.vercel.app

---

## Fitur Utama

### 1. Alur Kerja 4 Langkah
1. **Masukkan Data (`Step1Upload`)**
   - Pilih cabang penerbit (`SDA — Sidoarjo` atau `SBY — Surabaya`), atau deteksi cabang otomatis dari nama file Excel (`GUBENG`/`SURABAYA`/`SBY` → `SBY`, `SIDOARJO`/`SDA` → `SDA`).
   - Upload file Excel multi-worksheet (1 worksheet = 1 siswa) atau tambahkan siswa secara manual.
   - Bulan (Romawi) dan tahun terbit diisi otomatis mengikuti waktu saat ini.
2. **Periksa & Edit Data (`Step2EditData` & `TranscriptModal`)**
   - Validasi otomatis untuk mendeteksi nomor EC kosong, tanggal selesai belum terbaca, kode kursus belum terdaftar, serta selisih jam pelatihan (`JP`) atau `PREDIKAT` antara metadata Excel dan hasil perhitungan tabel.
   - Penyingkatan nama otomatis jika terlalu panjang untuk ukuran standar font `Anydore` (`83.6 pt`), dengan prioritas menyingkat `Muhammad` → `M.` dan `Ahmad`/`Achmad` → `A.` sambil menjaga gelar depan/belakang sesuai EYD.
   - Editor popup tabel transkrip (**Rapikan Spasi & Judul**, **Urutkan Nomor**, ubah jenis baris `Materi` / `Sub-Judul` / `Pemisah`, serta format **Bold**, **Italic**, dan **Courier New**).
3. **Preview & Pas Foto (`Step3Preview`, `AllCertificatesPreview`, `PhotoCropModal`)**
   - Mode preview **Semua Sertifikat** sekaligus maupun **Satu per Satu** (Depan, Belakang, atau 2 Sisi).
   - Klik langsung pada gambar sertifikat untuk mengedit No. Sertifikat, Nama, Kursus, Kode Kursus, Predikat, Durasi JP, dan Masa Berlaku.
   - Drag & resize posisi tabel transkrip serta pengaturan lanjutan offset/skala layout.
   - Popup pengaturan pas foto rasio 2:3 (`940 × 1410 px` untuk kotak `470 × 705 px`) dengan fitur drag, zoom, rotasi (`-180°..180°` + tombol `-90°`/`+90°`), kecerahan, kontras, dan garis bantu.
4. **Cek Akhir & Download (`Step4Download`, `ExportModal`, `preflight.ts`)**
   - Pemeriksaan data pra-unduh tanpa AI (`runBatchPreflightCheck`): mendeteksi nomor EC kembar, field wajib kosong, tabel transkrip kosong, dan catatan rekonsiliasi Excel.
   - Verifikasi hasil render per siswa sebelum mengunduh ke format:
     - **`.PDF`** (A4 landscape, 2 halaman per siswa: Halaman 1 Depan & Halaman 2 Transkrip)
     - **`.ZIP`** berisi `<NAMA> 1.png` dan `<NAMA> 2.png` (300 DPI)
     - Unduhan satuan per siswa (PNG atau PDF)

### 2. Bantu Rapikan dengan AI + Dual-Provider Failover
- Fitur opsional melalui tombol **Rapikan dengan AI** (`AiAssistModal` → `POST /api/ai-assist`).
- Hemat token: hanya mengirim daftar nama kursus unik (maksimal 50) dan teks materi unik (maksimal 60 baris), bukan seluruh isi workbook atau data pribadi siswa.
- **Provider 1 (Utama):** DeepSeek API (`DEEPSEEK_API_KEY`).
- **Provider 2 (Cadangan Otomatis):** Google Gemini API (`GEMINI_API_KEY`), otomatis aktif bila DeepSeek belum diisi, limit, atau gagal—dengan fallback multi-model (`gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-3-flash-preview`).
- Setiap saran kode kursus baru dan perbaikan typo tetap melewati konfirmasi centang pengguna dan menjaga formatting italic / `Courier New` pada `materiRuns`.

### 3. Pengaturan Cabang & Kode Kursus
- Melalui tombol **Pengaturan** (`SettingsModal`), admin dapat menambah atau mengubah mapping kode kursus serta profil cabang (logo Pemda, SK Dinas Pendidikan, SK Dinas Tenaga Kerja, nama & jabatan pimpinan).
- Perubahan tersimpan otomatis di `localStorage` browser.

---

## Teknologi yang Digunakan

- **Framework:** Next.js `15` (App Router), React `19`, TypeScript `5`
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React (`lucide-react`)
- **Excel Parsing & Rich Text:** `xlsx` + `jszip` (`excel-styles.ts`) untuk membaca formatting kata-per-kata (*rich-text runs*) dan gaya font langsung dari XML worksheet Excel
- **Rendering & Export:** HTML5 Canvas (`certificate-renderer.ts`), `pdf-lib`, `jszip`
- **Font Lokal (`public/fonts/`):** `Anydore`, `Exotc350 Bd BT`, `Poppins` (Regular–Black), `Calibri`, `Times New Roman`, `Arial`, dan `Courier New`

---

## Struktur Project

```text
├── public/
│   ├── assets/                 # Template sertifikat depan/belakang, logo, tanda tangan
│   └── fonts/                  # Berkas font lokal untuk konsistensi render Canvas
├── src/
│   ├── app/
│   │   ├── api/ai-assist/      # Endpoint GET/POST AI Assist + failover DeepSeek -> Gemini
│   │   ├── globals.css         # Deklarasi @font-face & token warna UI
│   │   ├── layout.tsx
│   │   └── page.tsx            # State utama & alur wizard 4 langkah
│   ├── components/
│   │   ├── steps/              # Step1Upload, Step2EditData, Step3Preview, Step4Download, AllCertificatesPreview
│   │   ├── AiAssistModal.tsx
│   │   ├── AppHeader.tsx
│   │   ├── ExportModal.tsx
│   │   ├── PhotoCropModal.tsx
│   │   ├── SettingsModal.tsx
│   │   ├── StepIndicator.tsx
│   │   └── TranscriptModal.tsx
│   ├── lib/
│   │   ├── branches.ts         # Profil default cabang SDA & SBY
│   │   ├── certificate-renderer.ts
│   │   ├── course-codes.ts     # Aturan mapping kode sertifikat
│   │   ├── dates.ts            # Parser tanggal Indonesia/Excel & masa berlaku +3 tahun
│   │   ├── excel-parser.ts     # Parser worksheet Excel & rekonsiliasi metadata
│   │   ├── excel-styles.ts     # Ekstraksi font/italic/rich-runs dari OOXML Excel
│   │   ├── exporter.ts         # Generator & verifikator PNG, ZIP, PDF
│   │   ├── grading.ts          # Konversi nilai, predikat, format gelar & penyingkatan nama
│   │   └── preflight.ts        # Validasi batch sebelum export
│   └── types/
│       └── certificate.ts      # Tipe data Certificate, TranscriptRow, BranchProfile, LayoutOverrides
├── .env.example                # Template environment variable API AI
└── .gitignore
```

---

## Format File Excel yang Didukung

Setiap worksheet dalam workbook dianggap mewakili satu siswa apabila memiliki header tabel transkrip dengan kolom:
- **`MATERI`**, **`NILAI`**, **`KETERANGAN`** (atau `KET`), dan **`JP`** (atau `JAM`).

Aturan pembacaan tabel dan metadata:
- Baris dengan teks `MATERI` tanpa angka `NILAI`/`JP` akan dibaca sebagai **Sub-Judul (`section`)** dalam huruf kapital tebal.
- Baris kosong di antara bagian tabel disimpan sebagai **Pemisah (`spacer`)**.
- Pembacaan baris transkrip berhenti otomatis saat menemukan baris ringkasan (`TOTAL`, `JUMLAH`, `RATA-RATA`, atau formula `AVERAGE` / `SUM`).
- Metadata di sebelah kanan tabel dibaca dari label seperti: `NO. EC`, `NAMA`, `GELAR`, `TANGGAL FINISH`, `MATERI` / `KURSUS`, `PREDIKAT`, dan `JAM PELATIHAN`.

---

## Menjalankan Secara Lokal

### 1. Prasyarat
- Node.js (direkomendasikan versi LTS / 20+) dan npm

### 2. Instalasi Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment Variable (Opsional untuk Fitur AI)
Aplikasi tetap dapat digunakan sepenuhnya untuk upload Excel, edit data, crop foto, hingga download PNG/PDF/ZIP tanpa API key. Jika ingin mengaktifkan fitur **Rapikan dengan AI**:

Salin file `.env.example` menjadi `.env.local`:
```powershell
Copy-Item .env.example .env.local
```

Lalu isi konfigurasi pada `.env.local`:
```env
# Provider 1 (Utama): DeepSeek / OpenAI-compatible API
DEEPSEEK_API_KEY=isi_api_key_anda
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com

# Provider 2 (Cadangan Otomatis): Google Gemini API
GEMINI_API_KEY=isi_api_key_gemini_anda
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Catatan:** Jangan menaruh API key di variabel `NEXT_PUBLIC_*`. Semua request ke API AI diproses di server melalui `/api/ai-assist`. Apabila Anda mengubah `.env.local`, restart server agar variabel baru terbaca.

### 4. Jalankan Server
Mode development:
```bash
npm run dev
```

Atau mode production lokal:
```bash
npm run build
npm run start
```

Buka `http://localhost:3000` di browser.

---

## Deploy ke Vercel

1. Push kode ke repository GitHub dan hubungkan ke project di Vercel (framework **Next.js** terdeteksi otomatis).
2. Buka **Vercel Project Settings → Environment Variables**, lalu tambahkan variabel sesuai `.env.example` (`DEEPSEEK_API_KEY`, `GEMINI_API_KEY`, serta opsional `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`, `GEMINI_MODEL`).
3. Deploy ulang apabila environment variables baru ditambahkan atau diubah.
4. File lokal seperti `.env`, `.env*.local`, file CorelDRAW (`*.cdr`), workbook data siswa (`*.xlsx`), dan gambar sampel (`AFRIL_*.png`) sudah masuk daftar `.gitignore` sehingga tidak ikut ter-commit ke repository.
