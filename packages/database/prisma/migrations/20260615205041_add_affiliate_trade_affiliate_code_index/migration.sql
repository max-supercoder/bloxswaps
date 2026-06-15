-- CreateIndex
CREATE INDEX CONCURRENTLY "affiliate_trade_affiliate_code_id_claimed_idx" ON "affiliate_trade"("affiliate_code_id", "claimed");
