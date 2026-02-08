/*
  Rename camelCase tradeId fkey column and createdAt column to be snake case
*/
-- DropForeignKey
ALTER TABLE "bot_trade" DROP CONSTRAINT "bot_trade_tradeId_fkey";

-- DropIndex
DROP INDEX "bot_trade_tradeId_status_execution_order_idx";

-- AlterTable
ALTER TABLE "bot" RENAME COLUMN "createdAt" TO "created_at";

-- AlterTable
ALTER TABLE "bot_trade" RENAME COLUMN "tradeId" TO "trade_id";

-- CreateIndex
CREATE INDEX "bot_trade_trade_id_status_execution_order_idx" ON "bot_trade"("trade_id", "status", "execution_order");

-- AddForeignKey
ALTER TABLE "bot_trade" ADD CONSTRAINT "bot_trade_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
