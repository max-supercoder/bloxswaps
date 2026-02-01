/*
  Warnings:

  - You are about to alter the column `amount` on the `site_balance_transaction` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(1000,2)`.
  - Added the required column `ending_site_balance` to the `site_balance_transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `starting_site_balance` to the `site_balance_transaction` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "site_balance_transaction" ADD COLUMN     "ending_site_balance" DECIMAL(1000,2) NOT NULL,
ADD COLUMN     "starting_site_balance" DECIMAL(1000,2) NOT NULL,
ALTER COLUMN "amount" SET DATA TYPE DECIMAL(1000,2);
