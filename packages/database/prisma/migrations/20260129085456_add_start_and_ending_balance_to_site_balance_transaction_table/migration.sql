/*
  Warnings:

  - Added the required column `endingSiteBalance` to the `site_balance_transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `startingSiteBalance` to the `site_balance_transaction` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "site_balance_transaction" ADD COLUMN     "endingSiteBalance" DECIMAL(65,30) NOT NULL,
ADD COLUMN     "startingSiteBalance" DECIMAL(65,30) NOT NULL;
