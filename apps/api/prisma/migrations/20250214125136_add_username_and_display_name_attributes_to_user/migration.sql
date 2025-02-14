/*
  Warnings:

  - Added the required column `roblox_display_name` to the `user` table without a default value. This is not possible if the table is not empty.
  - Added the required column `roblox_username` to the `user` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "user" ADD COLUMN     "roblox_display_name" TEXT NOT NULL,
ADD COLUMN     "roblox_username" TEXT NOT NULL;
