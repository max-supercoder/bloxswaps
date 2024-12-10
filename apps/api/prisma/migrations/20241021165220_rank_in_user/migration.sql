/*
  Warnings:

  - Added the required column `rank` to the `user` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `user` ADD COLUMN `rank` INTEGER NOT NULL;
