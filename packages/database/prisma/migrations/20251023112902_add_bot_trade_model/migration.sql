-- 1) Enums and prep
CREATE TYPE "BotTradeStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'TIMED_OUT', 'CANCELLED');

-- 2) Add new columns as NULLable for backfill
ALTER TABLE "trade"
  ADD COLUMN "user_items_value" DECIMAL(1000,2),
  ADD COLUMN "app_items_value"  DECIMAL(1000,2),
  ADD COLUMN "net_value"        DECIMAL(1000,2);

ALTER TABLE "trade_item"
  ADD COLUMN "botTradeId" INTEGER;

-- 3) Remap TradeRole values safely: GIVE/RECEIVE -> USER/APP
ALTER TYPE "TradeRole" RENAME TO "TradeRole_old";
CREATE TYPE "TradeRole" AS ENUM ('USER','APP');

ALTER TABLE "trade_item"
  ALTER COLUMN "trade_role" TYPE TEXT USING "trade_role"::text;

UPDATE "trade_item" SET "trade_role" = 'USER' WHERE "trade_role" = 'GIVE';
UPDATE "trade_item" SET "trade_role" = 'APP'  WHERE "trade_role" = 'RECEIVE';

ALTER TABLE "trade_item"
  ALTER COLUMN "trade_role" TYPE "TradeRole" USING "trade_role"::"TradeRole";

DROP TYPE "TradeRole_old";

-- 4) Create child table
CREATE TABLE "bot_trade" (
  "id"               SERIAL PRIMARY KEY,
  "status"           "BotTradeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "execution_order"  INTEGER NOT NULL,
  "tradeId"          TEXT NOT NULL,
  "bot_id"           TEXT NOT NULL
);

-- 5) Ensure the real bot exists (insert only if missing)
INSERT INTO "bot" ("id","name","createdAt","place_id","adb_port","link_code","lobby_owner","image")
SELECT
  '8454549112',
  'Boxswap3',
  '2025-05-22 10:27:10.375',
  '142823291',
  16448,
  '89127540439014250341704462994624',
  TRUE,
  'https://tr.rbxcdn.com/30DAY-AvatarHeadshot-D470320F7AA08AB6815F9E2A81A614A1-Png/180/180/AvatarHeadshot/Png/noFilter'
WHERE NOT EXISTS (
  SELECT 1 FROM "bot" b WHERE b."id" = '8454549112' OR b."name" = 'Boxswap3'
);

-- 6) Create one bot_trade per historical trade (cast CASE to enum)
INSERT INTO "bot_trade" ("status","execution_order","tradeId","bot_id")
SELECT
  (CASE t."status"
     WHEN 'COMPLETED' THEN 'COMPLETED'
     WHEN 'CANCELLED' THEN 'CANCELLED'
     ELSE 'IN_PROGRESS'
   END)::"BotTradeStatus" AS "status",
  1 AS "execution_order",
  t."id",
  (SELECT b."id" FROM "bot" b WHERE b."id" = '8454549112' OR b."name" = 'Boxswap3' LIMIT 1) AS "bot_id"
FROM "trade" t;

-- 7) Link all trade items to their new bot_trade
UPDATE "trade_item" ti
SET "botTradeId" = bt."id"
FROM "bot_trade" bt
WHERE bt."tradeId" = ti."trade_id";

-- 8) Backfill totals on trade
WITH sums AS (
  SELECT
    ti."trade_id" AS trade_id,
    COALESCE(SUM(CASE WHEN ti."trade_role" = 'APP'  THEN (ti."quantity"::numeric * p."sell_price") ELSE 0 END), 0) AS app_value,
    COALESCE(SUM(CASE WHEN ti."trade_role" = 'USER' THEN (ti."quantity"::numeric * p."buy_price")  ELSE 0 END), 0) AS user_value
  FROM "trade_item" ti
  JOIN "price" p ON p."id" = ti."price_id"
  GROUP BY ti."trade_id"
)
UPDATE "trade" t
SET "app_items_value"  = s.app_value,
    "user_items_value" = s.user_value,
    "net_value"        = s.app_value - s.user_value
FROM sums s
WHERE t."id" = s.trade_id;

-- For trades with no items, set zeros
UPDATE "trade" t
SET "app_items_value"  = COALESCE(t."app_items_value", 0),
    "user_items_value" = COALESCE(t."user_items_value", 0)
WHERE t."app_items_value" IS NULL OR t."user_items_value" IS NULL;

UPDATE "trade" t
SET "net_value" = COALESCE(t."app_items_value",0) - COALESCE(t."user_items_value",0)
WHERE t."net_value" IS NULL;

-- 9) Indexes and FKs, then tighten NOT NULL and drop legacy column
CREATE INDEX "bot_trade_tradeId_status_execution_order_idx" ON "bot_trade" ("tradeId","status","execution_order");
CREATE INDEX "bot_trade_bot_id_status_idx" ON "bot_trade" ("bot_id","status");
CREATE INDEX "trade_item_botTradeId_idx" ON "trade_item" ("botTradeId");

ALTER TABLE "bot_trade"
  ADD CONSTRAINT "bot_trade_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bot_trade"
  ADD CONSTRAINT "bot_trade_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "trade_item"
  ADD CONSTRAINT "trade_item_botTradeId_fkey" FOREIGN KEY ("botTradeId") REFERENCES "bot_trade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "trade_item" DROP CONSTRAINT IF EXISTS "trade_item_trade_id_fkey";
DROP INDEX IF EXISTS "trade_item_trade_id_idx";
ALTER TABLE "trade_item" DROP COLUMN "trade_id";

ALTER TABLE "trade_item"
  ALTER COLUMN "botTradeId" SET NOT NULL;

ALTER TABLE "trade"
  ALTER COLUMN "user_items_value" SET NOT NULL,
  ALTER COLUMN "app_items_value"  SET NOT NULL,
  ALTER COLUMN "net_value"        SET NOT NULL;

-- 10) Add new TradeStatus values at the end to avoid 'unsafe use' errors
ALTER TYPE "TradeStatus" ADD VALUE 'PARTIALLY_COMPLETED';
ALTER TYPE "TradeStatus" ADD VALUE 'TIMED_OUT';