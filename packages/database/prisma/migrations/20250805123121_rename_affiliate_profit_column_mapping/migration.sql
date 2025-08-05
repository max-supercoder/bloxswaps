/*
  Warnings:

  - You are about to drop the column `unclaimed_profit` on the `affiliate_trade` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "affiliate_trade" DROP COLUMN "unclaimed_profit",
ADD COLUMN     "affiliate_profit" DECIMAL(1000,2) NOT NULL DEFAULT 0;
