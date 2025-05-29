/*
  Warnings:

  - Added the required column `updated_at` to the `trade` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
-- Add the reason column (if it doesn't exist)
ALTER TABLE "trade" ADD COLUMN IF NOT EXISTS "reason" TEXT;

-- Add the updated_at column as nullable first
ALTER TABLE "trade" ADD COLUMN "updated_at" TIMESTAMP(3);

-- Set updated_at = created_at for all existing records
UPDATE "trade" SET "updated_at" = "created_at" WHERE "updated_at" IS NULL;

-- Now make the updated_at column NOT NULL
ALTER TABLE "trade" ALTER COLUMN "updated_at" SET NOT NULL;