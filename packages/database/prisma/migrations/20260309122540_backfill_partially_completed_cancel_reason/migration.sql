-- Backfill PARTIALLY_COMPLETED trades with TRADE_EXPIRED cancel reason
UPDATE "trade" SET "cancel_reason" = 'TRADE_EXPIRED' WHERE "status" = 'PARTIALLY_COMPLETED';