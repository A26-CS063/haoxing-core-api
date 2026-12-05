-- CreateTable
CREATE TABLE "site_contents_db" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "data" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" TEXT,

    CONSTRAINT "site_contents_db_pkey" PRIMARY KEY ("id")
);
