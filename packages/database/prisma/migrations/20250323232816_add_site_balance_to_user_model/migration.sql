/*
  Warnings:

  - Added the required column `site_balance` to the `user` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "user" ADD COLUMN     "site_balance" DECIMAL(1000,2) NOT NULL;
