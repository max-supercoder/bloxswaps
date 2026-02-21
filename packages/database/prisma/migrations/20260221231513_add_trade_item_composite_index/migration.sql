-- DropIndex
DROP INDEX "trade_item_bot_trade_id_idx";

-- DropIndex
DROP INDEX "trade_item_item_details_id_idx";

-- CreateIndex
CREATE INDEX "trade_item_trade_role_item_details_id_bot_trade_id_idx" ON "trade_item"("trade_role", "item_details_id", "bot_trade_id");
