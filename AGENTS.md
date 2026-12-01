# Haoxing Core API - Project Architecture & Domain Rules

This file defines mandatory system flow, domain references, and engineering guardrails for `haoxing-core-api`.

## 1. User Roles & Web Application Flow

Follow the official flowcharts in `docs/diagrams/`:

1. **Public Access (Landing Page Public):**
   - Visitors view Company Profile, Contact & Registration Info, Active Programs, and Active Class Schedules without authentication.
   - Public endpoints must only expose published landing content (`isPublished: true`) and active catalogs.
2. **Administrator Access (`/administrator/login`):**
   - Only `admin` and `pemilik` accounts authenticate to the web application via JWT.
   - **Students do NOT have web login or self-registration/self-pretest endpoints.** All student entries and pre-test scores are input by Admin.
   - `pemilik` has read-only access for monitoring and reports; mutations (`POST`, `PATCH`, `DELETE`) are restricted to `admin`.
3. **Four Core Admin Dashboard Views:**
   - **Input Nilai dan Data Diri Siswa + AI** (`docs/diagrams/Input nilai dan data siswa dengan AI.png`): Admin inputs student identity and DS assessment scores -> sent to AI service (FastAPI) for evaluation & level recommendation -> Admin reviews (`Hasil Sesuai?`): if rejected/adjusted, edit or override manually (`level_final_laoshi`); if accepted, save to database so data enters Student Management.
   - **Manajemen Data Siswa** (`docs/diagrams/Manajemen data siswa.png`): Full CRUD on student records, detail view (including assessment & enrollment history), status updates, and class enrollment with quota & schedule conflict checks.
   - **Manajemen Keuangan** (`docs/diagrams/Manajemen keuangan.png`): Record income (`pemasukan`) and expenses (`pengeluaran`), track refund requests, generate monthly financial summaries, support CSV export (`Export CSV`), and provide print-ready summary payloads (`Cetak Laporan`).
   - **Edit Konten Landing Page (CMS)** (`docs/diagrams/Edit konten landing page.png`): Admin edits website sections (text, images, banners), previews changes, and explicitly publishes them to update the public landing page.

## 2. Data Science Schema & Assessment Reference

All database schema changes, DTOs, validation schemas, and AI payload contracts must align with the Data Science reference datasets in `data/*.csv` and `docs/[Asah 2026] Project Plan - A26-CS063.docx`:

- **Pre-Test / Assessment Scoring (`data/assessments.csv`):**
  - Use the 6 speaking interview score components (`skor_pelafalan`, `skor_kelancaran`, `skor_tata_bahasa`, `skor_kosakata`, `skor_nada`, `skor_komunikasi`, plus `skor_total`), `level_diminta`, `level_saran_model` (AI output), `level_final_laoshi` (admin validation/override), and `catatan_laoshi`.
  - Always include a manual fallback so Admin can save `level_final_laoshi` even when the external AI FastAPI service fails or is unreachable.
- **Domain Entities (`data/*.csv`):**
  - Align `students` statuses (`calon`, `terdaftar`, `aktif`, `selesai`, `batal`) and optional profile fields (`alamat_kota`, `usia`, `sertifikat_hsk_tertinggi`, `is_archived`, `catatan`).
  - Separate `programs`, `teachers`, `periods`, and `classes` (`ruang`, `jam_mulai`, `jam_selesai`, `kuota`) for accurate teacher, room, and student schedule conflict detection.
  - Separate `payments` (`tunai | qris | transfer`, `dp | pelunasan`), `ledger` (`masuk | keluar` with DS categories), and `refunds` (`sudah_ikut_kelas`, `dapat_dipertimbangkan`).

## 3. Engineering & Quality Guardrails

- Follow `docs/code-conventions.md` (Feature-Based Modular Architecture under `src/modules/<feature>/`, Zero `any`, Zod `safeParse`, types in `src/types/`).
- Follow `docs/git-workflow.md` strictly with a **branch-first rule**:
  - **NEVER edit or implement features/fixes directly on `staging` or `main`.**
  - Before writing or modifying code for any new task, check the active branch (`git branch --show-current`) and create/switch to a dedicated short-lived branch off `staging` first (`feat/<task>`, `fix/<task>`, or `chore/<task>`).
  - Only after all checks pass on the task branch, commit and push the task branch (`git push -u origin <branch>`), then stop so a Pull Request to `staging` can be reviewed and merged on GitHub (do NOT merge directly into `staging` locally unless explicitly instructed).
- Language separation: English for all code identifiers, comments, internal logs, and tests; standard Indonesian for user-facing JSON `message` fields and validation errors; no emojis anywhere in code, logs, or responses.
- Before finalizing any module, ensure `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, and `npm run test:coverage` (>= 70% threshold) all pass.
