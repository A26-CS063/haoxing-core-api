# Panduan Integrasi Frontend (`haoxing-core-api`)

Dokumen ini berisi daftar Environment Variables Frontend, aturan integrasi bisnis dan keamanan, panduan testing via Swagger UI, serta referensi lengkap seluruh endpoint dan parameter request `haoxing-core-api`.

- **Base URL Production:** `https://haoxing-core-api.vercel.app`
- **Base URL Local Dev:** `http://localhost:3000` (atau sesuai `PORT` di `.env` backend)
- **Swagger UI (Interactive Docs):** `https://haoxing-core-api.vercel.app/api-docs`

---

## 1. Environment Variables untuk Frontend

Frontend **tidak pernah** berkomunikasi langsung ke PostgreSQL (Neon), Redis (Upstash), maupun layanan AI FastAPI. Seluruh akses database, cache, rate limit, dan AI sudah di-proxy oleh backend Express.

**Jangan pernah** menaruh `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, atau `AI_SERVICE_URL` di project Frontend.

### Untuk Next.js (`.env.local` & Vercel Frontend)

```env
NEXT_PUBLIC_API_BASE_URL="https://haoxing-core-api.vercel.app"
```

### Untuk Vite / React SPA (`.env.local` & Vercel Frontend)

```env
VITE_API_BASE_URL="https://haoxing-core-api.vercel.app"
```

### Untuk Pengembangan Lokal (Backend berjalan di mesin lokal)

```env
# Pilih sesuai framework FE:
NEXT_PUBLIC_API_BASE_URL="http://localhost:3000"
# atau
VITE_API_BASE_URL="http://localhost:3000"
```

### Checklist CORS di Vercel Backend (`haoxing-core-api`)
Ketika Frontend sudah memiliki domain preview/production sendiri, tambahkan origin FE (tanpa trailing slash `/`) ke Environment Variable `CORS_ORIGIN` di dashboard Vercel Backend `haoxing-core-api` (pisahkan dengan koma bila lebih dari satu), contoh:

```env
CORS_ORIGIN="http://localhost:5173,https://haoxing-web.vercel.app"
```

---

## 2. Hal-Hal Penting yang Wajib Diperhatikan Frontend

### A. Format Respons Standar & Status HTTP
Seluruh endpoint JSON menggunakan struktur konsisten:

- **Sukses (`200 OK` / `201 Created`):**
  ```json
  {
    "success": true,
    "message": "Pesan bahasa Indonesia untuk UI",
    "data": {}
  }
  ```
- **Gagal Validasi (`400 Bad Request`):**
  ```json
  {
    "success": false,
    "message": "Alasan kegagalan",
    "errors": {}
  }
  ```
  - Catatan khusus `PUT /api/v1/cms/content`: `errors` berbentuk array string (`string[]`) dan `message` langsung menyertakan alasan error pertama. Bila ukuran JSON melebihi 100 KB, API membalas `413 Payload Too Large`.
- **Angka Nominal / Harga (`Decimal`):** `priceIdr`, `amountIdr`, `totalIncomeIdr`, dll. dikembalikan sebagai **`string`** (contoh: `"750000"`, `"150000.00"`). Format terlebih dahulu di FE dengan `Number(...)` dan `Intl.NumberFormat('id-ID')`.
- **Tanggal & Waktu:** format tanggal ISO `YYYY-MM-DD` (atau ISO timestamp lengkap untuk `enrolledAt`, `createdAt`, `startDate`, `endDate`, `dpDeadline`).

### B. Autentikasi JWT, Auto-Refresh & RBAC (`admin` vs `pemilik`)
1. **Siswa tidak login:** Tidak ada login/registrasi mandiri untuk siswa di aplikasi web. Hanya akun `admin` dan `pemilik` yang login lewat `POST /api/v1/auth/login`.
2. **Header Token:** Kirim `Authorization: Bearer <accessToken>` pada seluruh endpoint non-publik.
3. **Refresh Token Flow:** `accessToken` berlaku `1d`, `refreshToken` berlaku `7d`. Pasang interceptor HTTP di FE:
   - Jika mendapat `401 Unauthorized` pada endpoint selain `/auth/login` dan `/auth/refresh`, panggil `POST /api/v1/auth/refresh` dengan `{ refreshToken }`.
   - Jika berhasil, simpan token baru dan ulangi request yang sempat `401`.
   - Jika `/auth/refresh` ikut gagal (`401`), bersihkan session lokal dan arahkan ke halaman `/administrator/login`.
4. **Role Guard di UI:**
   - `admin`: Akses penuh (baca + tambah/ubah/hapus + prediksi AI + simpan CMS).
   - `pemilik`: **Read-only monitoring.** Backend menolak seluruh `POST`, `PUT`, `PATCH`, dan `DELETE` oleh `pemilik` dengan `403 Forbidden`. Di UI, sembunyikan atau nonaktifkan tombol aksi mutasi saat `user.role === 'pemilik'`.

### C. Rate Limiting (`429 Too Many Requests`)
Backend melindungi endpoint dari spam per IP:
- Umum (`/api/v1/*`): maksimal **100 request / 15 menit**
- Login (`POST /api/v1/auth/login`): maksimal **5 percobaan / 15 menit**
- FAQ Gen AI (`POST /api/v1/public/faq` & `POST /api/v1/faq`): maksimal **20 pertanyaan / 15 menit**

Jika status `429`, tampilkan langsung pesan `response.message` ke user.

### D. Aturan Alur Fitur Khusus

1. **CMS Landing Page (`GET /api/v1/cms/content` & `PUT /api/v1/cms/content`):**
   - Jika admin belum pernah menyimpan CMS, `GET` membalas `200 OK` dengan `data: null`. FE wajib menyediakan konten default bawaan saat `data === null`.
   - `PUT` mengganti **seluruh dokumen JSON** (`hero`, `programs`, `tutors`, `contact`). Jangan kirim sebagian objek saja agar field lain tidak tertolak validasi `.strict()`.
   - Seluruh isi berupa **teks biasa (tanpa tag HTML)**; backend menolak tag HTML dan menolak `hero.imageUrl` selain kosong, `https://`, atau `/` (tanpa `http://`, `javascript:`, `data:`).
   - Ukuran payload maksimal **100 KB**.

2. **FAQ Gen AI (`POST /api/v1/public/faq` & `POST /api/v1/faq`):**
   - Karena layanan AI memakai model generatif (Gemini) yang bisa terkena cold start, set timeout HTTP client FE khusus endpoint `/faq` minimal **40.000 ms (40 detik)** dan tampilkan status loading.
   - Jika AI gagal atau timeout (`502` / `503` / `504`), tampilkan `response.message` dan sediakan tombol coba lagi.

3. **Pre-Test AI + Human-in-the-Loop (`assessments`):**
   - Ada 2 jalur prediksi berbeda:
     - **Shuo (1–5):** `POST /api/v1/assessments/predict-level` (wajib `level_diminta` 1–5 + 6 skor rubrik).
     - **HSK (1–4B):** `POST /api/v1/assessments/predict-hsk` (hanya 6 skor rubrik, tanpa `level_diminta`).
   - Endpoint prediksi **selalu membalas `200 OK`** meskipun FastAPI AI mati/timeout. Periksa field `data.aiStatus`:
     - `'live'`: hasil langsung dari model Data Science.
     - `'fallback'`: layanan AI tidak terjangkau, backend mengembalikan estimasi rule-based lokal beserta penjelasan di `data.aiMessage`. Tampilkan badge info/peringatan ke Admin, dan tetap izinkan Laoshi memilih atau override `finalLaoshiLevel` lalu simpan via `POST /api/v1/assessments`.
   - `POST /api/v1/assessments` mendukung onboarding siswa baru langsung (`newStudent`) maupun memilih siswa lama (`studentId`).

4. **Pendaftaran Kelas (`enrollments`):**
   - Selalu panggil `GET /api/v1/enrollments/check-conflict?studentId=...&classId=...` terlebih dahulu sebelum mengizinkan submit `POST /api/v1/enrollments` untuk menampilkan status kuota, bentrok jadwal, serta `warnings` (mis. belum pre-test).
   - Tangani `409 Conflict` saat `POST /api/v1/enrollments` jika kuota mendadak penuh atau bentrok.

5. **Export CSV & Print Keuangan (`finance/reports`):**
   - `GET /api/v1/finance/reports/export` mengembalikan file `text/csv`, **bukan JSON**. Fetch dengan header `Authorization: Bearer <token>`, baca sebagai `blob()`, lalu buat link download browser.
   - `GET /api/v1/finance/reports/print` mengembalikan JSON terstruktur siap render komponen cetak (`window.print()`).

### E. Header Telemetry & Caching untuk Debugging
Setiap respons menyertakan header berikut di tab Network DevTools:
- `X-Request-Id`: UUID request untuk dilacak di Vercel Logs (`[TELEMETRY]`).
- `X-Cache`: `HIT` (dari Redis), `MISS` (query DB + simpan ke Redis), atau `BYPASS` (langsung DB).
- `X-DB-Queries`: jumlah query Prisma ke database pada request tersebut (`0` saat `HIT`).

---

## 3. Persiapan Testing Cepat (Swagger UI / Postman / FE)

1. Buka `https://haoxing-core-api.vercel.app/api-docs` (atau `http://localhost:3000/api-docs`).
2. Jalankan `POST /api/v1/auth/login` menggunakan akun seeder:
   - **Admin (Read & Write):** `admin@haoxing.id` / `haoxing2026`
   - **Pemilik (Read-Only):** `pemilik@haoxing.id` / `haoxing2026`
3. Salin `accessToken`, klik **Authorize** di Swagger UI, tempel tokennya **tanpa** mengetik `Bearer`.

### Urutan Uji Integrasi yang Disarankan
1. **Public:** `GET /api/v1/cms/content`, `GET /api/v1/public/programs`, `GET /api/v1/public/classes`, `POST /api/v1/public/faq`.
2. **Auth:** `POST /api/v1/auth/login` -> `GET /api/v1/auth/me` -> uji `POST /api/v1/auth/refresh`.
3. **CMS:** `PUT /api/v1/cms/content` (sebagai `admin`) -> `GET /api/v1/cms/content`.
4. **Master Data:** `GET/POST/PATCH/DELETE` di `/api/v1/programs`, `/api/v1/programs/teachers`, `/api/v1/programs/periods`, dan `/api/v1/classes`.
5. **Pre-Test AI:** `POST /api/v1/assessments/predict-level` & `/predict-hsk` -> simpan via `POST /api/v1/assessments`.
6. **Siswa & Enrollment:** `POST /api/v1/students` -> `GET /api/v1/enrollments/check-conflict` -> `POST /api/v1/enrollments`.
7. **Keuangan & Ulasan:** `POST /api/v1/finance/payments` -> cek `GET /api/v1/finance/ledger` & `GET /api/v1/finance/reports/summary` -> cek `export` CSV.
8. **Uji RBAC Pemilik:** login ulang sebagai `pemilik@haoxing.id`, coba endpoint mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) dan pastikan menerima `403 Forbidden`.

---

## 4. Referensi Lengkap Endpoint & Parameter Request

### A. General
- `GET /api/v1/health` (Publik) — Cek status server & koneksi Neon DB (`200 OK` / `500`).

### B. Auth (`/api/v1/auth`)
- `POST /api/v1/auth/login` (Publik, limit 5/15m):
  - Wajib: `email` (`string` email), `password` (`string`).
  - Respons `data`: `{ user, accessToken, refreshToken }`.
- `POST /api/v1/auth/refresh` (Publik):
  - Wajib: `refreshToken` (`string`).
- `GET /api/v1/auth/me` (`admin`, `pemilik`): profil akun login saat ini.
- `PATCH /api/v1/auth/change-password` (`admin`, `pemilik`):
  - Wajib: `currentPassword`, `newPassword` (min 6 karakter), `confirmNewPassword` (sama dengan `newPassword`).
- `POST /api/v1/auth/logout` (Publik): hapus token di client (`200 OK`).

### C. Public Landing Catalog (`/api/v1/public`)
- `GET /api/v1/public/programs` (Publik):
  - Query opsional: `search`, `programType`, `requiresPretest` (`'true' | 'false'`).
- `GET /api/v1/public/classes` (Publik):
  - Query opsional: `periodId`, `programId`, `teacherId`, `search`, `page` (default `1`), `limit` (default `50`, max `500`).
- `POST /api/v1/public/faq` (Publik, limit 20/15m):
  - Wajib: `pertanyaan` (`string` 3–500 karakter; juga menerima alias `question`).

### D. CMS Landing Page (`/api/v1/cms/content`)
- `GET /api/v1/cms/content` (Publik, header `Cache-Control: public, max-age=60`): mengembalikan `SiteContent` atau `null`.
- `PUT /api/v1/cms/content` (Khusus `admin`, maks body 100 KB, seluruh teks tanpa HTML, tanpa field tambahan):
  - `hero`: `title` (wajib, max 80), `eyebrow` (max 80), `ctaLabel` (max 40), `subtitle` (max 400), `highlights` (max 5 item, tiap item max 40), `imageUrl` (kosong, `https://...`, atau `/...`).
  - `programs`: array max 12 item (`id` opsional, `name` wajib max 80, `description` max 300, `tag` max 30, `priceLabel` max 40, `priceNote` max 80, `features` max 10 item @ max 120).
  - `tutors`: array max 24 item (`id` opsional, `name` wajib max 80, `mode` `'online' | 'offline'`, `credentials` max 6 item @ max 120).
  - `contact`: `address` (max 300), `whatsapp` (wajib, 9–15 digit angka setelah buang karakter non-angka), `instagram` (kosong atau `@nama` / `nama` huruf/angka/`.`/`_` max 30).

### E. Students (`/api/v1/students`)
- `GET /api/v1/students` (`admin`, `pemilik`):
  - Query opsional: `search`, `status` (`calon | terdaftar | aktif | selesai | batal`), `hasPretest` (`'true' | 'false'`), `isArchived` (`'true' | 'false'`), `page`, `limit`.
- `GET /api/v1/students/{id}` (`admin`, `pemilik`): `id` bisa memakai `studentId` (`HX-26101`) atau `studentCode` (`HX-2026-0001`).
- `POST /api/v1/students` (Khusus `admin`):
  - Wajib: `fullName`, `phone`.
  - Opsional: `city`, `age` (`1–120`), `highestHskCert`, `status` (default `calon`), `hasPretest` (default `false`), `recommendedHsk`, `notes`.
- `PATCH /api/v1/students/{id}` (Khusus `admin`): minimal 1 field diisi (`fullName`, `phone`, `city`, `age`, `highestHskCert`, `status`, `hasPretest`, `recommendedHsk`, `isArchived`, `notes`).
- `DELETE /api/v1/students/{id}` (Khusus `admin`).

### F. Programs, Teachers & Periods (`/api/v1/programs`)
- `GET /api/v1/programs` (`admin`, `pemilik`): query opsional `search`, `programType`, `isActive` (`'true' | 'false'`), `requiresPretest` (`'true' | 'false'`).
- `GET /api/v1/programs/{id}` (`admin`, `pemilik`).
- `POST /api/v1/programs` (Khusus `admin`):
  - Wajib: `programName`, `programType`, `levelCode`, `availableModes`, `priceIdr` (`>= 0`).
  - Opsional: `defaultQuota` (default `15`), `sessionCount` (default `20`), `requiresPretest` (default `false`), `requiredHskCert`, `packageComponents`, `isActive` (default `true`).
- `PATCH /api/v1/programs/{id}` & `DELETE /api/v1/programs/{id}` (Khusus `admin`; `DELETE` ditolak `409` bila masih dipakai kelas/registrasi).
- **Teachers:**
  - `GET /api/v1/programs/teachers` & `GET /api/v1/programs/teachers/{id}` (`admin`, `pemilik`).
  - `POST /api/v1/programs/teachers` (Khusus `admin`): wajib `name` (max 100), `specialization` (max 255).
  - `PATCH /api/v1/programs/teachers/{id}` & `DELETE /api/v1/programs/teachers/{id}` (Khusus `admin`; `DELETE` ditolak `409` bila masih dipakai kelas/penilaian).
- **Periods:**
  - `GET /api/v1/programs/periods` & `GET /api/v1/programs/periods/{id}` (`admin`, `pemilik`).
  - `POST /api/v1/programs/periods` (Khusus `admin`): wajib `month` (`YYYY-MM`), `startDate` (`YYYY-MM-DD`), `endDate` (`YYYY-MM-DD`, harus `> startDate`), `dpDeadline` (`YYYY-MM-DD`, harus `<= endDate`); opsional `periodId` (otomatis `PRYYYYMM` bila kosong). Menolak duplikat `409`.
  - `PATCH /api/v1/programs/periods/{id}` & `DELETE /api/v1/programs/periods/{id}` (Khusus `admin`; `DELETE` ditolak `409` bila masih dipakai kelas/registrasi).

### G. Classes (`/api/v1/classes`)
- `GET /api/v1/classes` (`admin`, `pemilik`): query opsional `periodId`, `programId`, `teacherId`, `search`, `page`, `limit`.
- `GET /api/v1/classes/{id}` (`admin`, `pemilik`).
- `POST /api/v1/classes` (Khusus `admin`):
  - Wajib: `periodId`, `programId`, `groupName`, `teacherId`, `room`, `startTime` (`HH:mm`), `endTime` (`HH:mm`, `> startTime`). Opsional: `quotaMax`.
  - Menolak `409 Conflict` jika jadwal guru atau ruang bentrok di periode yang sama.
- `PATCH /api/v1/classes/{id}` & `DELETE /api/v1/classes/{id}` (Khusus `admin`; `PATCH` cek ulang bentrok `409`, `DELETE` ditolak `409` jika sudah ada siswa terdaftar).

### H. Enrollments (`/api/v1/enrollments`)
- `GET /api/v1/enrollments` (`admin`, `pemilik`): query opsional `studentId`, `classId`, `periodId`, `page`, `limit`.
- `GET /api/v1/enrollments/check-conflict` (`admin`, `pemilik`): query **wajib** `studentId` & `classId`.
- `POST /api/v1/enrollments` (Khusus `admin`):
  - Wajib: `studentId`, `classId`.
  - Opsional: `learningMode` (`online | offline`, default `offline`), `needsDorm` (`boolean`, default `false`), `registrationId` & `itemId` (harus berpasangan jika diisi).
- `DELETE /api/v1/enrollments/{id}` (Khusus `admin`).

### I. Assessments & AI Evaluation (`/api/v1/assessments`)
Seluruh endpoint bersifat internal (tanpa rute publik).
- `POST /api/v1/assessments/predict-level` (Khusus `admin`):
  - Wajib: `level_diminta` (`1..5` atau `"Shuo 3"`, alias `requestedLevel`) + 6 skor rubrik `0..100` (`pelafalan`, `kelancaran`, `tata_bahasa`, `kosakata`, `nada`, `komunikasi` atau versi camelCase `pronunciationScore`, `fluencyScore`, `grammarScore`, `vocabScore`, `toneScore`, `communicationScore`).
- `POST /api/v1/assessments/predict-hsk` (Khusus `admin`):
  - Wajib: 6 skor rubrik `0..100` (tanpa `level_diminta`).
- `GET /api/v1/assessments` (`admin`, `pemilik`): query opsional `search`, `studentId`, `registrationId`, `assessmentType` (`pretest_wawancara | nilai_akhir_kelas`), `evaluatorId`, `isValidated` (`true | false`), `page`, `limit`.
- `GET /api/v1/assessments/{id}` (`admin`, `pemilik`).
- `POST /api/v1/assessments` (Khusus `admin`):
  - Wajib: salah satu antara `studentId` atau `newStudent` (`{ fullName, phone, city?, age?, highestHskCert?, notes? }`), plus 6 skor rubrik `0..100`, dan `requestedLevel` bila jalur `shuo`.
  - Opsional: `registrationId`, `assessmentType` (default `pretest_wawancara`), `track` (`shuo | hsk`), `evaluatorId`, `assessmentDate` (`YYYY-MM-DD`), `modelSuggestedLevel`, `confidenceScore`, `finalLaoshiLevel`, `laoshiNotes`, `isValidated`, `skipAi` (`boolean`).
- `PATCH /api/v1/assessments/{id}` (Khusus `admin`): perbarui skor, `finalLaoshiLevel`, `laoshiNotes`, `isValidated`, atau kirim `reEvaluateAi: true` untuk hitung ulang saran AI.
- `DELETE /api/v1/assessments/{id}` (Khusus `admin`).

### J. Finance (`/api/v1/finance`)
- **Payments (`/payments`):**
  - `GET /api/v1/finance/payments` (`admin`, `pemilik`): query opsional `search`, `registrationId`, `studentId`, `method` (`tunai | qris | transfer`), `paymentKind` (`dp | pelunasan`), `month` (`YYYY-MM`), `startDate`, `endDate`, `page`, `limit`.
  - `GET /api/v1/finance/payments/{id}` (`admin`, `pemilik`).
  - `POST /api/v1/finance/payments` (Khusus `admin`): wajib `registrationId`, `amountIdr` (`> 0`), `method`, `paymentKind`; opsional `studentId`, `paidDate` (`YYYY-MM-DD`), `description`. Otomatis membuat entri kas `masuk`.
  - `DELETE /api/v1/finance/payments/{id}` (Khusus `admin`).
- **Ledger (`/ledger`):**
  - `GET /api/v1/finance/ledger` (`admin`, `pemilik`): query opsional `search`, `txType` (`masuk | keluar`), `category` (`pembayaran_siswa | sewa_studio | internet_listrik | iklan | gaji_pengajar | operasional_lain`), `month`, `startDate`, `endDate`, `page`, `limit`.
  - `GET /api/v1/finance/ledger/{id}` (`admin`, `pemilik`).
  - `POST /api/v1/finance/ledger` (Khusus `admin`): wajib `txType`, `category`, `description`, `amountIdr` (`> 0`); opsional `txDate` (`YYYY-MM-DD`).
  - `PATCH /api/v1/finance/ledger/{id}` & `DELETE /api/v1/finance/ledger/{id}` (Khusus `admin`; ditolak `409` bila transaksi berasal dari pembayaran siswa).
- **Refunds (`/refunds`):**
  - `GET /api/v1/finance/refunds` (`admin`, `pemilik`): query opsional `search`, `registrationId`, `studentId`, `hasAttendedClass` (`true | false`), `isEligible` (`true | false`), `startDate`, `endDate`, `page`, `limit`.
  - `GET /api/v1/finance/refunds/{id}` (`admin`, `pemilik`).
  - `POST /api/v1/finance/refunds` (Khusus `admin`): wajib `registrationId`, `reason`; opsional `studentId`, `requestDate`, `hasAttendedClass`, `notes`.
  - `PATCH /api/v1/finance/refunds/{id}` (Khusus `admin`): minimal 1 dari `hasAttendedClass`, `isEligible`, `notes`.
- **Reports (`/reports/*`):**
  - `GET /api/v1/finance/reports/summary` (`admin`, `pemilik`): query opsional `month` (`YYYY-MM`), `year` (`YYYY`), `startDate`, `endDate`, `txType`, `category`.
  - `GET /api/v1/finance/reports/export` (`admin`, `pemilik`): query sama + `exportType` (`ledger | payments`, default `ledger`) -> file `text/csv`.
  - `GET /api/v1/finance/reports/print` (`admin`, `pemilik`): query sama -> payload JSON siap cetak.

### K. Reviews (`/api/v1/reviews`)
- `GET /api/v1/reviews` (`admin`, `pemilik`): query opsional `search`, `studentId`, `rating` (`1–5`), `sentimentLabel` (`positif | negatif`), `page`, `limit`.
- `GET /api/v1/reviews/{id}` (`admin`, `pemilik`).
- `POST /api/v1/reviews` (Khusus `admin`): wajib `studentId`, `rating` (`1–5`), `reviewText`; opsional `reviewDate` (`YYYY-MM-DD`), `sentimentLabel`, `labelSource`.
- `PATCH /api/v1/reviews/{id}` & `DELETE /api/v1/reviews/{id}` (Khusus `admin`).

### L. FAQ Gen AI Dashboard (`/api/v1/faq`)
- `POST /api/v1/faq` (`admin`, `pemilik`, limit 20/15m): wajib `pertanyaan` (`3–500` karakter, alias `question`).
- `GET /api/v1/faq/history` (`admin`, `pemilik`): query opsional `search`, `status` (`success | failed`), `mode`, `startDate`, `endDate`, `page`, `limit`.
- `GET /api/v1/faq/history/{id}` (`admin`, `pemilik`): `id` UUID.
- `DELETE /api/v1/faq/history/{id}` (Khusus `admin`).
