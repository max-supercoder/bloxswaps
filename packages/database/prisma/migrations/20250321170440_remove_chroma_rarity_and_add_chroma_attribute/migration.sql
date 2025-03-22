/*
  Warnings:

  - The values [CHROMA] on the enum `ItemRarity` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ItemRarity_new" AS ENUM ('UNIQUE', 'ANCIENT', 'VINTAGE', 'GODLY', 'LEGENDARY', 'RARE', 'UNCOMMON', 'COMMON', 'CHRISTMAS', 'HALLOWEEN');
ALTER TABLE "item_details" ALTER COLUMN "rarity" TYPE "ItemRarity_new" USING ("rarity"::text::"ItemRarity_new");
ALTER TYPE "ItemRarity" RENAME TO "ItemRarity_old";
ALTER TYPE "ItemRarity_new" RENAME TO "ItemRarity";
DROP TYPE "ItemRarity_old";
COMMIT;

-- AlterTable
ALTER TABLE "item_details" ADD COLUMN     "chroma" BOOLEAN NOT NULL DEFAULT false;
