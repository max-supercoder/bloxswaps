-- CreateIndex
CREATE INDEX "price_item_details_id_created_at_idx" ON "price"("item_details_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "trade_user_id_status_created_at_idx" ON "trade"("user_id", "status", "created_at");
