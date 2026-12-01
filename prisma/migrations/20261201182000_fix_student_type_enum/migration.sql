-- AlterEnum
BEGIN;
CREATE TYPE "StudentType_new" AS ENUM ('baru', 'lanjutan');
ALTER TABLE "public"."registrations_db" ALTER COLUMN "jenis_siswa" DROP DEFAULT;
ALTER TABLE "registrations_db" ALTER COLUMN "jenis_siswa" TYPE "StudentType_new" USING ("jenis_siswa"::text::"StudentType_new");
ALTER TYPE "StudentType" RENAME TO "StudentType_old";
ALTER TYPE "StudentType_new" RENAME TO "StudentType";
DROP TYPE "public"."StudentType_old";
ALTER TABLE "registrations_db" ALTER COLUMN "jenis_siswa" SET DEFAULT 'baru';
COMMIT;
