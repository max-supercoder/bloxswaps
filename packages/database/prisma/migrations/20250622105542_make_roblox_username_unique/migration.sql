/*
  Warnings:

  - A unique constraint covering the columns `[roblox_username]` on the table `user` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "user_roblox_username_key" ON "user"("roblox_username");
