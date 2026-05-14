/*
  Warnings:

  - You are about to drop the column `available_quantity` on the `item_details` table. All the data in the column will be lost.
  - You are about to drop the column `total_quantity` on the `item_details` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "item_details" DROP COLUMN "available_quantity",
DROP COLUMN "total_quantity";
