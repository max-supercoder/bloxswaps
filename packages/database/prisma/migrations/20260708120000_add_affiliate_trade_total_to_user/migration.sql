-- AlterTable
ALTER TABLE "user" ADD COLUMN "affiliate_trade_total" DECIMAL(1000,2) NOT NULL DEFAULT 0;

-- Backfill each user's cumulative affiliate give value. Scoped to users who
-- actually have affiliate trades so we don't rewrite every row to its default 0.
UPDATE "user" AS u
SET "affiliate_trade_total" = agg.total
FROM (
  SELECT "user_id", SUM("trade_give_value") AS total
  FROM "affiliate_trade"
  GROUP BY "user_id"
) AS agg
WHERE u."id" = agg."user_id";
