# Panduan Alur Kerja Git (Git Workflow)

Panduan praktis alur kerja Git di repositori **`haoxing-core-api`**.

---

## 1. Branch Utama

Repositori ini menggunakan satu branch utama:

- **`main`**: Branch utama tempat pengembangan fitur, perbaikan bug, pembaruan dokumen, sekaligus versi siap demo/jalankan.

*(Catatan: Tidak ada branch `staging` terpisah. Pengerjaan dilakukan langsung di `main`, kecuali saat memang ingin bereksperimen sementara pada branch terpisah).*

---

## 2. Alur Pengerjaan Sehari-hari

### 1. Pull Perubahan Terbaru

Sebelum mulai ngoding, pastikan branch `main` lokal sudah sinkron dengan remote:

```bash
git checkout main
git pull origin main
```

### 2. Code & Verify

Setelah selesai mengubah kode, jalankan pengecekan lokal agar kode tetap rapi dan lolos GitHub Actions CI:

```bash
npm run format:check
npm run lint
npx tsc --noEmit
npm run test:coverage
```

### 3. Commit & Push ke `main`

Gunakan pesan komit yang deskriptif dan ringkas (format Conventional Commits):

- `feat(students): tambah endpoint crud siswa`
- `fix(auth): perbaiki validasi refresh token`
- `docs(api): perbarui panduan testing swagger`

Lalu commit dan push langsung ke `main`:

```bash
git add -A
git commit -m "feat(scope): deskripsi singkat"
git push origin main
```

---

## 3. Checklist Sebelum Push ke `main`

Pastikan beberapa poin ini aman sebelum commit dan push:

- [ ] Sudah `git pull origin main` jika ada perubahan dari rekan lain.
- [ ] Tidak menggunakan tipe `any` (manfaatkan type-safety TypeScript).
- [ ] Pesan respons API (`message`) menggunakan Bahasa Indonesia yang ramah pengguna.
- [ ] Seluruh pemeriksaan lokal lolos (`npm run format:check`, `npm run lint`, `npx tsc --noEmit`, dan `npm run test:coverage`).
