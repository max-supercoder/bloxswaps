-- CreateIndex
CREATE INDEX "trade_status_idx" ON "trade"("status");

-- CreateIndex
CREATE INDEX "trade_item_item_details_id_idx" ON "trade_item"("item_details_id");

-- CreateIndex
CREATE INDEX "trade_item_trade_id_idx" ON "trade_item"("trade_id");

-- CreateIndex
CREATE INDEX "user_inventory_user_id_idx" ON "user_inventory"("user_id");
