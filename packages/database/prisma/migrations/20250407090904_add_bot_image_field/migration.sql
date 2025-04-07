/*
  Warnings:

  - You are about to drop the column `userId` on the `trade` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `user_inventory` table. All the data in the column will be lost.
  - Added the required column `user_id` to the `trade` table without a default value. This is not possible if the table is not empty.
  - Added the required column `user_id` to the `user_inventory` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "inventory_request" DROP CONSTRAINT "inventory_request_user_id_fkey";

-- DropForeignKey
ALTER TABLE "trade" DROP CONSTRAINT "trade_userId_fkey";

-- DropForeignKey
ALTER TABLE "user_inventory" DROP CONSTRAINT "user_inventory_userId_fkey";

-- AlterTable
ALTER TABLE "bot" ADD COLUMN     "image" TEXT;

-- AlterTable
ALTER TABLE "trade" DROP COLUMN "userId",
ADD COLUMN     "user_id" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "user_inventory" DROP COLUMN "userId",
ADD COLUMN     "user_id" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "trade" ADD CONSTRAINT "trade_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_request" ADD CONSTRAINT "inventory_request_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("roblox_user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
