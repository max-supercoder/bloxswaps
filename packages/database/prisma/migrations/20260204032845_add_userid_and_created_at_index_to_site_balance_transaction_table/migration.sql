-- CreateIndex
CREATE INDEX "site_balance_transaction_user_id_created_at_idx" ON "site_balance_transaction"("user_id", "created_at" DESC);
