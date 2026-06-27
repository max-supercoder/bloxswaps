-- AlterTable
ALTER TABLE "trade_item" ADD COLUMN     "completed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill both denormalized columns from each item's bot trade in one pass:
-- created_at mirrors the parent trade's timestamp; completed reflects whether the
-- bot trade actually finished (only COMPLETED trades count as real trade volume).
UPDATE "trade_item" ti
SET "created_at" = t."created_at",
    "completed" = (bt."status" = 'COMPLETED')
FROM "bot_trade" bt
JOIN "trade" t ON t."id" = bt."trade_id"
WHERE ti."bot_trade_id" = bt."id";

-- CreateIndex
CREATE INDEX "trade_item_item_details_id_completed_created_at_trade_role__idx" ON "trade_item"("item_details_id", "completed", "created_at", "trade_role", "quantity");
