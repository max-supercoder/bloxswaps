/*
  Warnings:

  - Made the column `place_id` on table `bot` required. This step will fail if there are existing NULL values in that column.
  - Made the column `adb_port` on table `bot` required. This step will fail if there are existing NULL values in that column.
  - Made the column `link_code` on table `bot` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "BotType" AS ENUM ('TRADING', 'STORAGE');

-- AlterTable
ALTER TABLE "bot" ADD COLUMN     "type" "BotType" NOT NULL DEFAULT 'TRADING',
ALTER COLUMN "place_id" SET NOT NULL,
ALTER COLUMN "adb_port" SET NOT NULL,
ALTER COLUMN "link_code" SET NOT NULL;
