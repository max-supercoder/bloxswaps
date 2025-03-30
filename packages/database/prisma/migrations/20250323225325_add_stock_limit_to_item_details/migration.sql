/*
  Warnings:

  - Added the required column `stock_limit` to the `item_details` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "item_details" ADD COLUMN     "stock_limit" INTEGER NOT NULL;
