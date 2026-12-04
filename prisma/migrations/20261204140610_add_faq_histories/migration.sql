-- CreateEnum
CREATE TYPE "FaqQueryStatus" AS ENUM ('success', 'failed');

-- CreateTable
CREATE TABLE "faq_histories_db" (
    "faq_id" UUID NOT NULL,
    "pertanyaan" TEXT NOT NULL,
    "jawaban" TEXT,
    "sumber" JSONB,
    "mode" TEXT,
    "status" "FaqQueryStatus" NOT NULL DEFAULT 'success',
    "pesan_error" TEXT,
    "waktu_respon_ms" INTEGER,
    "ip_pengguna" TEXT,
    "diminta_oleh" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faq_histories_db_pkey" PRIMARY KEY ("faq_id")
);

-- AddForeignKey
ALTER TABLE "faq_histories_db" ADD CONSTRAINT "faq_histories_db_diminta_oleh_fkey" FOREIGN KEY ("diminta_oleh") REFERENCES "users_db"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
