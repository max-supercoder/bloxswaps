/*
  Warnings:

  - This migration adds the `updated_at` column to the `trade` table as nullable.
*/

-- AlterTable
-- Add the reason column (if it doesn't exist)
ALTER TABLE "trade" ADD COLUMN IF NOT EXISTS "reason" TEXT;

-- Add the updated_at column as nullable
ALTER TABLE "trade" ADD COLUMN "updated_at" TIMESTAMP(3);

-- Note: We're keeping updated_at as NULL initially
-- It will be updated automatically when records are modified