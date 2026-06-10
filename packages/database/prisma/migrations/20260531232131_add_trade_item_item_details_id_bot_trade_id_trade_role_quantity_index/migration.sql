-- DropIndex
DROP INDEX "trade_item_item_details_id_idx";

-- CreateIndex
CREATE INDEX "trade_item_item_details_id_bot_trade_id_trade_role_quantity_idx" ON "trade_item"("item_details_id", "bot_trade_id", "trade_role", "quantity");
