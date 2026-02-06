/*
  Warnings:

  - You are about to drop the column `botTradeId` on the `trade_item` table. All the data in the column will be lost.
  - Added the required column `bot_trade_id` to the `trade_item` table without a default value. This is not possible if the table is not empty.

  Renames the camelCase botTradeId foreign key on the trade item table to bot_trade_id

*/
-- DropForeignKey
ALTER TABLE "trade_item" DROP CONSTRAINT "trade_item_botTradeId_fkey";

-- DropIndex
DROP INDEX "trade_item_botTradeId_idx";

-- AlterTable
ALTER TABLE "trade_item" RENAME COLUMN "botTradeId" TO "bot_trade_id";

-- CreateIndex
CREATE INDEX "trade_item_bot_trade_id_idx" ON "trade_item"("bot_trade_id");

-- AddForeignKey
ALTER TABLE "trade_item" ADD CONSTRAINT "trade_item_bot_trade_id_fkey" FOREIGN KEY ("bot_trade_id") REFERENCES "bot_trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
