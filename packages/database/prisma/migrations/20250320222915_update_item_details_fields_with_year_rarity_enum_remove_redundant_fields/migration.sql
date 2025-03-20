/*
  Warnings:

  - You are about to drop the column `category` on the `item_details` table. All the data in the column will be lost.
  - Added the required column `year` to the `item_details` table without a default value. This is not possible if the table is not empty.
  - Made the column `display_name` on table `item_details` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `rarity` to the `item_details` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ItemRarity" AS ENUM ('UNIQUE', 'ANCIENT', 'VINTAGE', 'CHROMA', 'GODLY', 'LEGENDARY', 'RARE', 'UNCOMMON', 'COMMON', 'CHRISTMAS', 'HALLOWEEN');

-- AlterTable
ALTER TABLE "item_details" DROP COLUMN "category",
ADD COLUMN     "year" INTEGER NOT NULL,
ALTER COLUMN "display_name" SET NOT NULL,
DROP COLUMN "rarity",
ADD COLUMN     "rarity" "ItemRarity" NOT NULL;

-- DropEnum
DROP TYPE "ItemCategory";
