-- CreateIndex
CREATE INDEX "inventory_request_user_id_completed_at_created_at_idx" ON "inventory_request"("user_id", "completed_at", "created_at");
