/*
  Warnings:

  - You are about to drop the column `request_id` on the `inventory_request` table. All the data in the column will be lost.
  - Added the required column `user_id` to the `inventory_request` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "inventory_request" DROP CONSTRAINT "inventory_request_request_id_fkey";

-- DropForeignKey
ALTER TABLE "user_inventory" DROP CONSTRAINT "user_inventory_userId_fkey";

-- AlterTable
ALTER TABLE "inventory_request" DROP COLUMN "request_id",
ADD COLUMN     "user_id" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("roblox_user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_request" ADD CONSTRAINT "inventory_request_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("roblox_user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
