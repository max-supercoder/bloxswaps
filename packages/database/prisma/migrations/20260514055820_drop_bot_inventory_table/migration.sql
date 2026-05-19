/*
  Warnings:

  - You are about to drop the `bot_inventory` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[bot_trade_id,reason]` on the table `site_balance_transaction` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "bot_inventory" DROP CONSTRAINT "bot_inventory_bot_id_fkey";

-- DropForeignKey
ALTER TABLE "bot_inventory" DROP CONSTRAINT "bot_inventory_item_details_id_fkey";

-- DropTable
DROP TABLE "bot_inventory";

-- CreateIndex
CREATE UNIQUE INDEX "site_balance_transaction_bot_trade_id_reason_key" ON "site_balance_transaction"("bot_trade_id", "reason");
