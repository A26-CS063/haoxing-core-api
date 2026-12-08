# Panduan Testing & Referensi Parameter Swagger API (`haoxing-core-api`)

Dokumen ini menjadi panduan praktis bagi tim Frontend, Backend, maupun penguji untuk melakukan testing seluruh endpoint aktif melalui **Swagger UI** (`https://haoxing-core-api.vercel.app/api-docs` untuk server online, atau `http://localhost:3000/api-docs` untuk lokal).

---

## 1. Persiapan Sebelum Testing di Swagger UI

1. **Pilih server:**
   - **Online (Production Vercel):** langsung buka `https://haoxing-core-api.vercel.app/api-docs` (pastikan dropdown *Servers* di Swagger berada di `/ - Active Server (Current Origin)`).
   - **Lokal:** jalankan `npm run dev`, lalu buka `http://localhost:3000/api-docs`.
2. Lakukan login melalui endpoint `POST /api/v1/auth/login` menggunakan salah satu akun seeder:
   - **Admin (Akses Penuh Read & Write):** `admin@haoxing.id` / password: `haoxing2026`
   - **Pemilik (Read-Only Monitoring):** `pemilik@haoxing.id` / password: `haoxing2026`
4. Salin nilai `accessToken` dari respons JSON login.
5. Klik tombol **Authorize** di pojok kanan atas area endpoint Swagger, lalu tempel **hanya token JWT-nya saja** (tanpa mengetik kata `Bearer`).

### Catatan Token & Rate Limiting:
- `accessToken` berlaku sesuai `JWT_EXPIRES_IN` (default `1d`). Jika kedaluwarsa (`401`), gunakan endpoint `POST /api/v1/auth/refresh` dengan `refreshToken` (berlaku `7d`) untuk mendapat pasangan token baru.
- Endpoint `/api/v1/auth/login` dibatasi **maksimal 5 request per 15 menit per IP** (`authLimiter`). Jika melewati batas, server mengembalikan `429 Too Many Requests`.

---

## 2. Daftar Endpoint & Parameter (Wajib vs Opsional)

### A. General

#### `GET /api/v1/health`
- **Akses:** Publik (tanpa token).
- **Parameter:** Tidak ada.
- **Expected Response:** `200 OK` jika server dan koneksi Neon PostgreSQL aktif.

---

### B. Auth (`/api/v1/auth`)

#### 1. `POST /api/v1/auth/login`
- **Akses:** Publik.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan / Contoh |
| :--- | :--- | :--- | :--- |
| `email` | **Wajib** | `string` (email) | Contoh: `"admin@haoxing.id"` |
| `password` | **Wajib** | `string` | Minimal 1 karakter. Contoh: `"haoxing2026"` |

- **Status Code:** `200 OK` (sukses + `accessToken` & `refreshToken`), `400 Bad Request` (validasi gagal), `401 Unauthorized` (kredensial salah), `429 Too Many Requests`.

#### 2. `POST /api/v1/auth/refresh`
- **Akses:** Publik.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `refreshToken` | **Wajib** | `string` | Token refresh hasil respons `/login`. |

- **Status Code:** `200 OK`, `400 Bad Request`, `401 Unauthorized` (token tidak valid/kedaluwarsa).

#### 3. `GET /api/v1/auth/me`
- **Akses:** Protected (`admin`, `pemilik`) — wajib header `Authorization: Bearer <token>`.
- **Parameter:** Tidak ada.
- **Status Code:** `200 OK`, `401 Unauthorized`, `404 Not Found`.

#### 4. `PATCH /api/v1/auth/change-password`
- **Akses:** Protected (`admin`, `pemilik`).
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `currentPassword` | **Wajib** | `string` | Password saat ini. |
| `newPassword` | **Wajib** | `string` | Minimal 6 karakter. |
| `confirmNewPassword` | **Wajib** | `string` | Harus sama persis dengan `newPassword`. |

- **Status Code:** `200 OK`, `400 Bad Request`, `401 Unauthorized`.

#### 5. `POST /api/v1/auth/logout`
- **Akses:** Publik.
- **Parameter:** Tidak ada (client menghapus token dari penyimpanan lokal).
- **Status Code:** `200 OK`.

---

### C. Public Catalog (`/api/v1/public`)

Digunakan untuk halaman Landing Page Public (tanpa login).

#### 1. `GET /api/v1/public/programs`
- **Akses:** Publik.
- **Query Parameters:**

| Parameter | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `search` | Opsional | `string` | Cari berdasarkan `programName`, `levelCode`, atau `programId`. |
| `programType` | Opsional | `string` | Contoh: `hsk`, `grammar`, `shuo`, `basic`, `paket`. |
| `requiresPretest` | Opsional | `'true' \| 'false'` | Filter program yang butuh pre-test. |

#### 2. `GET /api/v1/public/classes`
- **Akses:** Publik.
- **Query Parameters:**

| Parameter | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `periodId` | Opsional | `string` | Contoh: `"PR202612"` |
| `programId` | Opsional | `string` | Contoh: `"P01"` |
| `teacherId` | Opsional | `string` | Contoh: `"T03"` |
| `search` | Opsional | `string` | Cari kelas berdasarkan program, ruang, kelompok, atau nama laoshi. |
| `page` | Opsional | `number` | Default `1` (minimal `1`). |
| `limit` | Opsional | `number` | Default `50` (rentang `1`–`500`). |

---

### D. Students (`/api/v1/students`)

#### 1. `GET /api/v1/students`
- **Akses:** Protected (`admin`, `pemilik`).
- **Query Parameters:**

| Parameter | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `search` | Opsional | `string` | Cari di `fullName`, `studentId`, `studentCode`, `phone`, `city`. |
| `status` | Opsional | Enum | Salah satu dari: `calon`, `terdaftar`, `aktif`, `selesai`, `batal`. |
| `hasPretest` | Opsional | `'true' \| 'false'` | Filter status keikutsertaan pre-test. |
| `isArchived` | Opsional | `'true' \| 'false'` | Filter siswa yang diarsipkan. |
| `page` | Opsional | `number` | Default `1`. |
| `limit` | Opsional | `number` | Default `50` (maksimal `500`). |

#### 2. `GET /api/v1/students/{id}`
- **Akses:** Protected (`admin`, `pemilik`).
- **Path Parameter:** `id` (**Wajib**) — dapat menggunakan `studentId` (`"S0001"` / `"HX-26101"`) maupun `studentCode` (`"HX-2026-0001"`).

#### 3. `POST /api/v1/students`
- **Akses:** Khusus **`admin`** (jika pakai token `pemilik`, akan ditolak `403 Forbidden`).
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `fullName` | **Wajib** | `string` | Tidak boleh kosong atau spasi saja. |
| `phone` | **Wajib** | `string` | Tidak boleh kosong atau spasi saja. |
| `city` | Opsional | `string \| null` | Kota asal siswa. |
| `age` | Opsional | `integer \| null` | Rentang `1`–`120`. |
| `highestHskCert` | Opsional | `string \| null` | Contoh: `"HSK 1"`. |
| `status` | Opsional | Enum | `calon \| terdaftar \| aktif \| selesai \| batal` (default `"calon"`). |
| `hasPretest` | Opsional | `boolean` | Default `false`. |
| `recommendedHsk` | Opsional | `string \| null` | Jika `hasPretest: false` & tidak diisi, otomatis terisi `"Belum ditentukan (Wajib Pre-Test)"`. |
| `notes` | Opsional | `string \| null` | Catatan tambahan admin. |

- **Contoh JSON Minimal (Valid):**
  ```json
  {
    "fullName": "Nadia Putri Maharani",
    "phone": "0812-3456-7810"
  }
  ```

#### 4. `PATCH /api/v1/students/{id}`
- **Akses:** Khusus **`admin`**.
- **Path Parameter:** `id` (**Wajib**) — `studentId`.
- **Request Body (JSON):** Minimal **1 field** harus dikirim (tidak boleh `{}`):
  - Field opsional: `fullName`, `phone`, `city`, `age`, `highestHskCert`, `status`, `hasPretest`, `recommendedHsk`, `isArchived` (`boolean`), `notes`.

#### 5. `DELETE /api/v1/students/{id}`
- **Akses:** Khusus **`admin`**.
- **Path Parameter:** `id` (**Wajib**) — `studentId`.

---

### E. Programs, Teachers & Periods (`/api/v1/programs`)

#### 1. `GET /api/v1/programs`
- **Akses:** Protected (`admin`, `pemilik`).
- **Query Parameters (semua Opsional):** `search`, `programType`, `isActive` (`'true' | 'false'`), `requiresPretest` (`'true' | 'false'`).

#### 2. Teachers & Periods (`/api/v1/programs/teachers` & `/api/v1/programs/periods`)
- `GET /api/v1/programs/teachers` & `GET /api/v1/programs/teachers/{id}` (`admin`, `pemilik`) — Mengambil daftar dan detail pengajar (`teacherId`).
- `POST /api/v1/programs/teachers`, `PATCH /api/v1/programs/teachers/{id}`, `DELETE /api/v1/programs/teachers/{id}` (Khusus `admin`) — Tambah/ubah/hapus pengajar (`name`, `specialization`), otomatis mengosongkan cache `teachers` & `classes`, dan menolak hapus `409` jika masih terikat jadwal kelas atau penilaian.
- `GET /api/v1/programs/periods` & `GET /api/v1/programs/periods/{id}` (`admin`, `pemilik`) — Mengambil daftar dan detail periode (`periodId`).
- `POST /api/v1/programs/periods`, `PATCH /api/v1/programs/periods/{id}`, `DELETE /api/v1/programs/periods/{id}` (Khusus `admin`) — Buka/ubah/hapus periode (`month` format `YYYY-MM`, `startDate`, `endDate`, `dpDeadline`), otomatis mengosongkan cache `periods` & `classes`, menolak duplikat bulan/ID (`409`) serta hapus periode yang masih dipakai kelas/registrasi (`409`).

#### 3. `GET /api/v1/programs/{id}`
- **Akses:** Protected (`admin`, `pemilik`).
- **Path Parameter:** `id` (**Wajib**) — contoh `"P01"`.

#### 4. `POST /api/v1/programs`
- **Akses:** Khusus **`admin`**.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `programName` | **Wajib** | `string` | Contoh: `"HSK 5"` |
| `programType` | **Wajib** | `string` | Contoh: `"hsk"`, `"grammar"`, `"shuo"`, `"basic"`, `"paket"` |
| `levelCode` | **Wajib** | `string` | Contoh: `"HSK 5"` |
| `availableModes` | **Wajib** | `string` | Contoh: `"online,offline"` atau `"offline"` |
| `priceIdr` | **Wajib** | `number` | Angka `>= 0`. Contoh: `1300000` |
| `defaultQuota` | Opsional | `integer` | Minimal `1` (default `15`). |
| `sessionCount` | Opsional | `integer` | Minimal `1` (default `20`). |
| `requiresPretest` | Opsional | `boolean` | Default `false`. |
| `requiredHskCert` | Opsional | `string \| null` | Contoh: `"HSK 4"` |
| `packageComponents` | Opsional | `string \| null` | Contoh: `"HSK 1\|Grammar 1\|Shuo 1"` |
| `isActive` | Opsional | `boolean` | Default `true`. |

#### 5. `PATCH /api/v1/programs/{id}` & `DELETE /api/v1/programs/{id}`
- **Akses:** Khusus **`admin`**.
- **Path Parameter:** `id` (**Wajib**).
- Catatan `PATCH`: Minimal 1 field diisi. Catatan `DELETE`: Ditolak `409 Conflict` jika program masih dipakai oleh jadwal kelas atau item pendaftaran.

---

### F. Classes (`/api/v1/classes`)

#### 1. `GET /api/v1/classes` & `GET /api/v1/classes/{id}`
- **Akses:** Protected (`admin`, `pemilik`).
- **Query Parameters (`GET /`):** `periodId`, `programId`, `teacherId`, `search`, `page` (default `1`), `limit` (default `50`).
- **Path Parameter (`GET /{id}`):** `id` (**Wajib** — contoh `"C0001"`).

#### 2. `POST /api/v1/classes`
- **Akses:** Khusus **`admin`**.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `periodId` | **Wajib** | `string` | Harus valid di `periods_db` (contoh: `"PR202612"`). |
| `programId` | **Wajib** | `string` | Harus valid di `programs_db` (contoh: `"P01"`). |
| `groupName` | **Wajib** | `string` | Nama kelompok (contoh: `"A"`, `"B"`). |
| `teacherId` | **Wajib** | `string` | Harus valid di `teachers_db` (contoh: `"T03"`). |
| `room` | **Wajib** | `string` | Contoh: `"Shanghai B"` |
| `startTime` | **Wajib** | `string` | Format `HH:mm` (contoh: `"08:45"`). |
| `endTime` | **Wajib** | `string` | Format `HH:mm`, harus lebih besar dari `startTime` (contoh: `"10:15"`). |
| `quotaMax` | Opsional | `integer` | Minimal `1`. Jika kosong, memakai `defaultQuota` dari program. |

- **Status Code:** `201 Created`, `400 Bad Request` (jam tidak valid), `404 Not Found` (periode/program/pengajar tidak ditemukan), **`409 Conflict`** (jadwal pengajar atau ruangan bentrok di periode yang sama).

#### 3. `PATCH /api/v1/classes/{id}` & `DELETE /api/v1/classes/{id}`
- **Akses:** Khusus **`admin`**.
- **PATCH Fields (semua Opsional, minimal 1):** `groupName`, `teacherId`, `room`, `startTime`, `endTime`, `quotaMax`. Otomatis mengecek ulang bentrok pengajar dan ruangan (`409`).
- **DELETE:** Ditolak `409 Conflict` jika kelas sudah memiliki siswa terdaftar.

---

### G. Enrollments (`/api/v1/enrollments`)

#### 1. `GET /api/v1/enrollments`
- **Akses:** Protected (`admin`, `pemilik`).
- **Query Parameters (semua Opsional):** `studentId`, `classId`, `periodId`, `page` (default `1`), `limit` (default `50`).

#### 2. `GET /api/v1/enrollments/check-conflict`
- **Akses:** Protected (`admin`, `pemilik`).
- **Query Parameters:**

| Parameter | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `studentId` | **Wajib** | `string` | `studentId` atau `studentCode` siswa. |
| `classId` | **Wajib** | `string` | ID jadwal kelas tujuan (contoh: `"C0001"`). |

- **Status Code:** `200 OK` (mengembalikan `eligible: true/false`, `remainingQuota`, `conflicts`, `warnings`), `400 Bad Request`, `404 Not Found`.

#### 3. `POST /api/v1/enrollments`
- **Akses:** Khusus **`admin`**.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `studentId` | **Wajib** | `string` | `studentId` atau `studentCode`. |
| `classId` | **Wajib** | `string` | ID kelas tujuan (contoh: `"C0001"`). |
| `learningMode` | Opsional | `'online' \| 'offline'` | Default `"offline"`. |
| `needsDorm` | Opsional | `boolean` | Default `false`. |
| `registrationId` | Opsional | `string` | Isi hanya jika menautkan ke registrasi yang sudah ada (harus berpasangan dengan `itemId`). |
| `itemId` | Opsional | `string` | ID item pendaftaran terkait. |

- **Contoh JSON Minimal (Valid):**
  ```json
  {
    "studentId": "S0001",
    "classId": "C0001"
  }
  ```
- **Status Code:** `201 Created`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`, **`409 Conflict`** (kuota penuh, sudah terdaftar di kelas yang sama, atau jadwal siswa bentrok di jam & periode yang sama).

- **DELETE:** `DELETE /api/v1/enrollments/{id}` (Khusus `admin`, `id` = `enrollmentId` contoh `"E00001"`).

---

### H. Finance (`/api/v1/finance`)

#### 1. Pembayaran Siswa (`/payments`)
- `GET /api/v1/finance/payments` (`admin`, `pemilik`) — Query opsional: `search`, `registrationId`, `studentId`, `method` (`tunai | qris | transfer`), `paymentKind` (`dp | pelunasan`), `month` (`YYYY-MM`), `startDate`, `endDate`, `page`, `limit`.
- `GET /api/v1/finance/payments/{id}` (`admin`, `pemilik`) — Detail pembayaran + ringkasan `totalPaidForRegistrationIdr` & `remainingBalanceIdr`.
- `POST /api/v1/finance/payments` (Khusus `admin`) — Otomatis mencatat transaksi `masuk` (`pembayaran_siswa`) ke buku kas `Ledger`:

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `registrationId` | **Wajib** | `string` | ID registrasi siswa (contoh: `"G0001"`). |
| `amountIdr` | **Wajib** | `number` | Nominal pembayaran (> 0). |
| `method` | **Wajib** | `'tunai' \| 'qris' \| 'transfer'` | Metode pembayaran. |
| `paymentKind` | **Wajib** | `'dp' \| 'pelunasan'` | Jenis pembayaran. |
| `studentId` | Opsional | `string` | Jika diisi, harus sesuai dengan pemilik `registrationId`. |
| `paidDate` | Opsional | `YYYY-MM-DD` | Default tanggal hari ini. |
| `description` | Opsional | `string` | Keterangan tambahan pada entri kas. |

- `DELETE /api/v1/finance/payments/{id}` (Khusus `admin`) — Menghapus pembayaran beserta entri kas yang tertaut.

#### 2. Buku Kas Digital (`/ledger`)
- `GET /api/v1/finance/ledger` (`admin`, `pemilik`) — Query opsional: `search`, `txType` (`masuk | keluar`), `category` (`pembayaran_siswa | sewa_studio | internet_listrik | iklan | gaji_pengajar | operasional_lain`), `month`, `startDate`, `endDate`, `page`, `limit`.
- `POST /api/v1/finance/ledger` (Khusus `admin`) — Wajib: `txType`, `category`, `description`, `amountIdr`. Opsional: `txDate` (`YYYY-MM-DD`).
- `PATCH /api/v1/finance/ledger/{id}` & `DELETE /api/v1/finance/ledger/{id}` (Khusus `admin`) — Ditolak `409 Conflict` jika entri kas tertaut ke pembayaran siswa (harus dihapus melalui endpoint `payments`).

#### 3. Pengajuan Refund (`/refunds`)
- `GET /api/v1/finance/refunds` (`admin`, `pemilik`) — Query opsional: `search`, `registrationId`, `studentId`, `hasAttendedClass` (`true | false`), `isEligible` (`true | false`), `startDate`, `endDate`, `page`, `limit`.
- `POST /api/v1/finance/refunds` (Khusus `admin`) — Wajib: `registrationId`, `reason`. Opsional: `studentId`, `requestDate`, `hasAttendedClass` (jika dikosongkan, sistem otomatis mengecek kehadiran dari data enrollment), `notes`.
- `PATCH /api/v1/finance/refunds/{id}` (Khusus `admin`) — Opsional (minimal 1): `hasAttendedClass`, `isEligible`, `notes`.

#### 4. Laporan Keuangan, Export CSV & Cetak Laporan (`/reports/*`)
- `GET /api/v1/finance/reports/summary` (`admin`, `pemilik`) — Query opsional: `month` (`YYYY-MM`), `year` (`YYYY`), `startDate`, `endDate`, `txType`, `category`.
- `GET /api/v1/finance/reports/export` (`admin`, `pemilik`) — Query opsional sama + `exportType` (`ledger | payments`, default `ledger`). Mengembalikan file CSV (`text/csv`).
- `GET /api/v1/finance/reports/print` (`admin`, `pemilik`) — Mengembalikan payload JSON siap cetak beserta ringkasan kategori, metode bayar, refund, dan daftar transaksi.

---

### I. Reviews (`/api/v1/reviews`)

- `GET /api/v1/reviews` (`admin`, `pemilik`) — Query opsional: `search`, `studentId`, `rating` (`1..5`), `sentimentLabel` (`positif | negatif`), `page`, `limit`.
- `GET /api/v1/reviews/{id}` (`admin`, `pemilik`) — Detail 1 ulasan siswa.
- `POST /api/v1/reviews` (Khusus `admin`) — Wajib: `studentId`, `rating` (`1..5`), `reviewText`. Opsional: `reviewDate` (`YYYY-MM-DD`), `sentimentLabel` (`positif | negatif | null`), `labelSource`.
- `PATCH /api/v1/reviews/{id}` & `DELETE /api/v1/reviews/{id}` (Khusus `admin`).

---

### J. FAQ Gen AI Proxy & History (`/api/v1/public/faq` & `/api/v1/faq`)

#### 1. `POST /api/v1/public/faq` (Publik) & `POST /api/v1/faq` (`admin`, `pemilik`)
- **Fungsi:** Meneruskan pertanyaan ke layanan Gen AI FastAPI melalui backend (tidak langsung dari Frontend), mengembalikan `jawaban`, `sumber`, `mode`, serta menyimpan seluruh riwayat sukses maupun gagal/timeout secara persisten ke tabel `faq_histories_db`.
- **Rate Limit:** Maksimal 20 request / 15 menit per IP.
- **Request Body (JSON):**

| Field | Status | Tipe | Keterangan |
| :--- | :--- | :--- | :--- |
| `pertanyaan` | **Wajib** | `string` (3–500 karakter) | Pertanyaan calon siswa/pengguna (juga mendukung alias `question`). |

- **Contoh JSON:**
  ```json
  {
    "pertanyaan": "halo mau tanya tanya kelas nih"
  }
  ```
- **Status Code:** `200 OK`, `400 Bad Request`, `429 Too Many Requests`, `502 Bad Gateway`, `503 Service Unavailable`, `504 Gateway Timeout`.

#### 2. Riwayat Hasil Gen AI (`/api/v1/faq/history`)
- `GET /api/v1/faq/history` (`admin`, `pemilik`) — Query opsional: `search`, `status` (`success | failed`), `mode`, `startDate`, `endDate`, `page`, `limit`.
- `GET /api/v1/faq/history/{id}` (`admin`, `pemilik`) — `id` UUID riwayat FAQ.
- `DELETE /api/v1/faq/history/{id}` (Khusus `admin`).

---

### K. Assessments (`/api/v1/assessments`)

Seluruh endpoint `assessments` bersifat internal (wajib Bearer JWT, tidak memiliki rute publik). Operasi baca terbuka untuk `admin` dan `pemilik`, sedangkan prediksi AI dan mutasi data khusus `admin`.

- `POST /api/v1/assessments/predict-level` (Khusus `admin`) — Proxy prediksi saran level Shuo (`1..5`) ke FastAPI `/api/v1/predict-level`. Mendukung field `level_diminta` (angka `1..5` atau `"Shuo 3"`) + 6 skor rubrik (`pelafalan`, `kelancaran`, `tata_bahasa`, `kosakata`, `nada`, `komunikasi`) maupun versi camelCase (`requestedLevel`, `pronunciationScore`, dst.). Jika layanan AI tidak tersedia/timeout, backend otomatis menjalankan 1x retry lalu mengembalikan estimasi fallback lokal (`aiStatus: "fallback"`) dengan status `200 OK`.
- `POST /api/v1/assessments/predict-hsk` (Khusus `admin`) — Proxy prediksi saran level HSK (`HSK 1`, `HSK 2`, `HSK 3`, `HSK 4A`, `HSK 4B`) ke FastAPI `/api/v1/predict-hsk` menggunakan 6 skor rubrik tanpa `level_diminta`.
- `GET /api/v1/assessments` (`admin`, `pemilik`) — Daftar penilaian siswa. Query opsional: `search`, `studentId`, `registrationId`, `assessmentType` (`pretest_wawancara | nilai_akhir_kelas`), `evaluatorId`, `isValidated` (`true | false`), `page`, `limit`.
- `GET /api/v1/assessments/{id}` (`admin`, `pemilik`) — Detail 1 penilaian (mis. `A0823`).
- `POST /api/v1/assessments` (Khusus `admin`) — Simpan hasil penilaian pre-test beserta 6 skor rubrik. Wajib menyertakan salah satu antara `studentId` (siswa yang sudah ada) atau objek `newStudent` (`fullName`, `phone`, opsional `city`, `age`, `highestHskCert`, `notes`) untuk onboarding otomatis. Jika `finalLaoshiLevel` diisi dan tervalidasi, `hasPretest`, `recommendedHsk`, serta `Registration.pretestStatus` ikut disinkronkan secara transaksional.
- `PATCH /api/v1/assessments/{id}` (Khusus `admin`) — Perbarui skor, ubah/override `finalLaoshiLevel` secara manual, ubah status validasi, atau kirim `reEvaluateAi: true` untuk meminta saran ulang dari FastAPI.
- `DELETE /api/v1/assessments/{id}` (Khusus `admin`) — Hapus 1 record penilaian siswa.

---

### L. CMS Landing Page (`/api/v1/cms/*`)

- `GET /api/v1/cms/content` (**Publik**) — Mengembalikan dokumen JSON isi landing page (`{ success, message, data }`, atau `data: null` jika belum pernah disimpan) beserta header `Cache-Control: public, max-age=60`.
- `PUT /api/v1/cms/content` (Khusus `admin`; `pemilik` ditolak `403`) — Mengganti seluruh dokumen `SiteContent` (`hero`, `programs`, `tutors`, `contact`) pada baris `id = "main"` di tabel `site_contents_db`. Menolak tag HTML, URL gambar selain kosong/`https://`/`/`, field tidak dikenal, serta body > 100 KB (`413 Payload Too Large`).
- `POST /api/v1/cms/upload` (Khusus `admin`; `pemilik` ditolak `403`) — Mengunggah gambar ke Cloudinary (`multipart/form-data` dengan field file `image` berformat JPG, PNG, atau WebP maksimal `4 MB`, dan field opsional `section`: `hero | programs | tutors | general`, default `hero`). Mengembalikan `201 Created` berisi `url` (`https://res.cloudinary.com/...`), `publicId`, `format`, `bytes`, `width`, dan `height` untuk dipakai pada konten CMS (misalnya `hero.imageUrl`).

---

## 3. Urutan Skenario Uji Cepat di Swagger UI

1. **Public Check:** Coba `GET /api/v1/public/programs`, `GET /api/v1/public/classes`, `GET /api/v1/cms/content`, dan `POST /api/v1/public/faq` tanpa login (`200 OK`).
2. **Auth Flow:** Jalankan `POST /api/v1/auth/login` dengan akun `admin@haoxing.id` -> salin `accessToken` -> klik **Authorize** dan tempel tokennya -> cek `GET /api/v1/auth/me` (`200 OK`).
3. **CMS Upload & Update:** Uji `POST /api/v1/cms/upload` sebagai `admin` dengan gambar PNG/JPG/WebP (`201 Created`) -> salin `data.url` ke `hero.imageUrl` -> uji `PUT /api/v1/cms/content` (`200 OK`), lalu cek `GET /api/v1/cms/content` untuk memastikan konten baru tersimpan.
4. **Pre-Test AI & Assessments:** Uji `POST /api/v1/assessments/predict-level` dan `POST /api/v1/assessments/predict-hsk` (`200 OK`) -> simpan hasil ke `POST /api/v1/assessments` (`201 Created`).
5. **Students CRUD:** Tambah siswa baru lewat `POST /api/v1/students` (cukup isi `fullName` & `phone`) -> cek ID otomatis `HX-26xxx` -> uji input kosong `{ "fullName": "  ", "phone": "" }` (`400 Bad Request`).
6. **Pre-flight & Enroll:** Ambil `classId` dari `GET /api/v1/classes` -> uji `GET /api/v1/enrollments/check-conflict?studentId=<ID>&classId=<CLASS_ID>` -> lanjut `POST /api/v1/enrollments` (`201 Created`).
7. **Finance & Reports:** Uji `GET /api/v1/finance/reports/summary?year=2026`, tambah pembayaran via `POST /api/v1/finance/payments` -> cek otomatis masuk ke `GET /api/v1/finance/ledger`, lalu uji `GET /api/v1/finance/reports/export?month=2026-11`.
8. **Test Bentrok & RBAC:**
   - Daftarkan siswa yang sama ke kelas lain di periode & jam bentrok -> harus ditolak `409 Conflict`.
   - Login ulang memakai `pemilik@haoxing.id`, ganti token di **Authorize**, lalu coba `POST /api/v1/students`, `PUT /api/v1/cms/content`, `POST /api/v1/assessments/predict-level`, atau `POST /api/v1/finance/payments` -> harus ditolak `403 Forbidden`.
