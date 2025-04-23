/*
  Warnings:

  - The primary key for the `trade` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `userId` on the `trade` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `user_inventory` table. All the data in the column will be lost.
  - Added the required column `user_id` to the `trade` table without a default value. This is not possible if the table is not empty.
  - Added the required column `user_id` to the `user_inventory` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "trade" DROP CONSTRAINT "trade_userId_fkey";

-- DropForeignKey
ALTER TABLE "trade_item" DROP CONSTRAINT "trade_item_trade_id_fkey";

-- DropForeignKey
ALTER TABLE "user_inventory" DROP CONSTRAINT "user_inventory_userId_fkey";

-- AlterTable
ALTER TABLE "bot" ADD COLUMN     "image" TEXT;

-- AlterTable
ALTER TABLE "trade" DROP CONSTRAINT "trade_pkey",
DROP COLUMN "userId",
ADD COLUMN     "user_id" TEXT NOT NULL,
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "trade_pkey" PRIMARY KEY ("id");
DROP SEQUENCE "trade_id_seq";

-- AlterTable
ALTER TABLE "trade_item" ALTER COLUMN "trade_id" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "user_inventory" DROP COLUMN "userId",
ADD COLUMN     "user_id" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "trade" ADD CONSTRAINT "trade_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
