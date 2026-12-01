-- CreateEnum
CREATE TYPE "StudentType" AS ENUM ('baru', 'lama');

-- CreateEnum
CREATE TYPE "LearningMode" AS ENUM ('online', 'offline');

-- CreateEnum
CREATE TYPE "PretestStatus" AS ENUM ('tidak_perlu', 'belum', 'sudah', 'dilewati');

-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('pretest_wawancara', 'nilai_akhir_kelas');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('tunai', 'qris', 'transfer');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('dp', 'pelunasan');

-- CreateEnum
CREATE TYPE "LedgerCategory" AS ENUM ('pembayaran_siswa', 'sewa_studio', 'internet_listrik', 'iklan', 'gaji_pengajar', 'operasional_lain');

-- CreateEnum
CREATE TYPE "ReviewSentiment" AS ENUM ('positif', 'negatif');

-- AlterEnum
ALTER TYPE "StudentStatus" ADD VALUE 'selesai';

-- DropForeignKey
ALTER TABLE "cashbook_refund_db" DROP CONSTRAINT "cashbook_refund_db_recorded_by_fkey";

-- DropForeignKey
ALTER TABLE "cashbook_refund_db" DROP CONSTRAINT "cashbook_refund_db_student_id_fkey";

-- DropForeignKey
ALTER TABLE "enrollment_db" DROP CONSTRAINT "enrollment_db_class_id_fkey";

-- DropForeignKey
ALTER TABLE "pretest_ai_db" DROP CONSTRAINT "pretest_ai_db_student_id_fkey";

-- AlterTable
ALTER TABLE "enrollment_db" DROP CONSTRAINT "enrollment_db_pkey",
DROP COLUMN "paid_amount_idr",
DROP COLUMN "payment_status",
DROP COLUMN "schedule_slot",
ADD COLUMN     "item_id" TEXT NOT NULL,
ADD COLUMN     "registration_id" TEXT NOT NULL,
ALTER COLUMN "enrollment_id" SET DATA TYPE TEXT,
ADD CONSTRAINT "enrollment_db_pkey" PRIMARY KEY ("enrollment_id");

-- AlterTable
ALTER TABLE "student_db" ADD COLUMN     "alamat_kota" TEXT,
ADD COLUMN     "catatan" TEXT,
ADD COLUMN     "is_archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kode_siswa" TEXT,
ADD COLUMN     "sertifikat_hsk_tertinggi" TEXT,
ADD COLUMN     "usia" INTEGER;

-- AlterTable
ALTER TABLE "users_db" ADD COLUMN     "is_aktif" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "user_code" TEXT;

-- DropTable
DROP TABLE "cashbook_refund_db";

-- DropTable
DROP TABLE "pretest_ai_db";

-- DropTable
DROP TABLE "program_class_db";

-- DropEnum
DROP TYPE "ProgramCategory";

-- CreateTable
CREATE TABLE "teachers_db" (
    "teacher_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "spesialisasi" TEXT NOT NULL,

    CONSTRAINT "teachers_db_pkey" PRIMARY KEY ("teacher_id")
);

-- CreateTable
CREATE TABLE "periods_db" (
    "period_id" TEXT NOT NULL,
    "bulan" TEXT NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "batas_dp" DATE NOT NULL,

    CONSTRAINT "periods_db_pkey" PRIMARY KEY ("period_id")
);

-- CreateTable
CREATE TABLE "programs_db" (
    "program_id" TEXT NOT NULL,
    "nama_program" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "level_kode" TEXT NOT NULL,
    "mode_tersedia" TEXT NOT NULL,
    "harga_idr" DECIMAL(12,2) NOT NULL,
    "kuota" INTEGER NOT NULL,
    "jumlah_pertemuan" INTEGER NOT NULL,
    "butuh_pretest" BOOLEAN NOT NULL DEFAULT false,
    "syarat_sertifikat_hsk" TEXT,
    "komponen_paket" TEXT,
    "is_aktif" BOOLEAN NOT NULL DEFAULT true,
    "faq_vectors" JSONB,

    CONSTRAINT "programs_db_pkey" PRIMARY KEY ("program_id")
);

-- CreateTable
CREATE TABLE "classes_db" (
    "class_id" TEXT NOT NULL,
    "period_id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "kelompok" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "ruang" TEXT NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "kuota" INTEGER NOT NULL,

    CONSTRAINT "classes_db_pkey" PRIMARY KEY ("class_id")
);

-- CreateTable
CREATE TABLE "registrations_db" (
    "registration_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "period_id" TEXT NOT NULL,
    "tanggal_daftar" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jenis_siswa" "StudentType" NOT NULL DEFAULT 'baru',
    "mode_belajar" "LearningMode" NOT NULL DEFAULT 'offline',
    "butuh_asrama" BOOLEAN NOT NULL DEFAULT false,
    "status" "StudentStatus" NOT NULL DEFAULT 'calon',
    "pretest_status" "PretestStatus" NOT NULL DEFAULT 'belum',
    "harga_total_idr" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "registrations_db_pkey" PRIMARY KEY ("registration_id")
);

-- CreateTable
CREATE TABLE "registration_items_db" (
    "item_id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "program_diminta_id" TEXT NOT NULL,
    "harga_idr" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "registration_items_db_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "assessments_db" (
    "assessment_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "registration_id" TEXT,
    "jenis_penilaian" "AssessmentType" NOT NULL DEFAULT 'pretest_wawancara',
    "level_diminta" TEXT NOT NULL,
    "penilai_id" TEXT,
    "tanggal" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "skor_pelafalan" DOUBLE PRECISION NOT NULL,
    "skor_kelancaran" DOUBLE PRECISION NOT NULL,
    "skor_tata_bahasa" DOUBLE PRECISION NOT NULL,
    "skor_kosakata" DOUBLE PRECISION NOT NULL,
    "skor_nada" DOUBLE PRECISION NOT NULL,
    "skor_komunikasi" DOUBLE PRECISION NOT NULL,
    "skor_total" DOUBLE PRECISION NOT NULL,
    "level_saran_model" TEXT,
    "confidence_score" DOUBLE PRECISION,
    "level_final_laoshi" TEXT,
    "catatan_laoshi" TEXT,
    "is_validated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "assessments_db_pkey" PRIMARY KEY ("assessment_id")
);

-- CreateTable
CREATE TABLE "payments_db" (
    "payment_id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "tanggal_bayar" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jumlah_idr" DECIMAL(12,2) NOT NULL,
    "metode" "PaymentMethod" NOT NULL,
    "jenis" "PaymentKind" NOT NULL,
    "diinput_oleh" UUID,

    CONSTRAINT "payments_db_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "ledger_db" (
    "tx_id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipe" "TransactionType" NOT NULL,
    "kategori" "LedgerCategory" NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "nominal_idr" DECIMAL(12,2) NOT NULL,
    "payment_id" TEXT,

    CONSTRAINT "ledger_db_pkey" PRIMARY KEY ("tx_id")
);

-- CreateTable
CREATE TABLE "refunds_db" (
    "refund_id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "tanggal_permintaan" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "alasan" TEXT NOT NULL,
    "sudah_ikut_kelas" BOOLEAN NOT NULL DEFAULT false,
    "dapat_dipertimbangkan" BOOLEAN NOT NULL DEFAULT false,
    "no_refund_policy" BOOLEAN NOT NULL DEFAULT true,
    "catatan" TEXT,

    CONSTRAINT "refunds_db_pkey" PRIMARY KEY ("refund_id")
);

-- CreateTable
CREATE TABLE "status_history_db" (
    "history_id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "status_lama" "StudentStatus",
    "status_baru" "StudentStatus" NOT NULL,
    "tahap_batal" TEXT,
    "alasan_kategori" TEXT,
    "alasan_catatan" TEXT,
    "diubah_oleh" UUID,
    "waktu_perubahan" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_history_db_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "reviews_db" (
    "review_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rating" INTEGER NOT NULL,
    "teks_ulasan" TEXT NOT NULL,
    "label_sentimen" "ReviewSentiment",
    "sumber_label" TEXT,

    CONSTRAINT "reviews_db_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "landing_contents_db" (
    "content_id" UUID NOT NULL,
    "section_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "body_text" TEXT NOT NULL,
    "image_url" TEXT,
    "metadata_json" JSONB,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "updated_by" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "landing_contents_db_pkey" PRIMARY KEY ("content_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "landing_contents_db_section_key_key" ON "landing_contents_db"("section_key");

-- CreateIndex
CREATE UNIQUE INDEX "student_db_kode_siswa_key" ON "student_db"("kode_siswa");

-- CreateIndex
CREATE UNIQUE INDEX "users_db_user_code_key" ON "users_db"("user_code");

-- AddForeignKey
ALTER TABLE "classes_db" ADD CONSTRAINT "classes_db_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods_db"("period_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classes_db" ADD CONSTRAINT "classes_db_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs_db"("program_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classes_db" ADD CONSTRAINT "classes_db_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers_db"("teacher_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations_db" ADD CONSTRAINT "registrations_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations_db" ADD CONSTRAINT "registrations_db_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods_db"("period_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_items_db" ADD CONSTRAINT "registration_items_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_items_db" ADD CONSTRAINT "registration_items_db_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs_db"("program_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_items_db" ADD CONSTRAINT "registration_items_db_program_diminta_id_fkey" FOREIGN KEY ("program_diminta_id") REFERENCES "programs_db"("program_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_db" ADD CONSTRAINT "enrollment_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_db" ADD CONSTRAINT "enrollment_db_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "registration_items_db"("item_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_db" ADD CONSTRAINT "enrollment_db_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes_db"("class_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments_db" ADD CONSTRAINT "assessments_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments_db" ADD CONSTRAINT "assessments_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments_db" ADD CONSTRAINT "assessments_db_penilai_id_fkey" FOREIGN KEY ("penilai_id") REFERENCES "teachers_db"("teacher_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments_db" ADD CONSTRAINT "payments_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments_db" ADD CONSTRAINT "payments_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments_db" ADD CONSTRAINT "payments_db_diinput_oleh_fkey" FOREIGN KEY ("diinput_oleh") REFERENCES "users_db"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_db" ADD CONSTRAINT "ledger_db_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments_db"("payment_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds_db" ADD CONSTRAINT "refunds_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds_db" ADD CONSTRAINT "refunds_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history_db" ADD CONSTRAINT "status_history_db_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations_db"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history_db" ADD CONSTRAINT "status_history_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history_db" ADD CONSTRAINT "status_history_db_diubah_oleh_fkey" FOREIGN KEY ("diubah_oleh") REFERENCES "users_db"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews_db" ADD CONSTRAINT "reviews_db_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_db"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_contents_db" ADD CONSTRAINT "landing_contents_db_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users_db"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
