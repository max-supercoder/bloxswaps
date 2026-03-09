-- CreateEnum
CREATE TYPE "TradeCancelReason" AS ENUM ('USER_CANCELLED', 'DECLINED_IN_GAME', 'PLAYER_LEFT', 'PARENT_TRADE_INACTIVE', 'FRAUD_DETECTED', 'BOT_ITEMS_MISMATCHED', 'USER_MISSING_ITEMS', 'BOT_MISSING_ITEMS', 'BOT_INVENTORY_UNAVAILABLE', 'BOT_TIMEOUT', 'TRADE_EXPIRED');

-- Map existing string reason values to enum values
UPDATE "trade" SET "reason" = 'USER_CANCELLED' WHERE "reason" = 'Trade cancelled by user';
UPDATE "trade" SET "reason" = 'DECLINED_IN_GAME' WHERE "reason" = 'Trade declined in-game' OR "reason" = 'Trade cancelled/declined';
UPDATE "trade" SET "reason" = 'PLAYER_LEFT' WHERE "reason" = 'Player left the game during trade';
UPDATE "trade" SET "reason" = 'PARENT_TRADE_INACTIVE' WHERE "reason" = 'Parent trade no longer active in database';
UPDATE "trade" SET "reason" = 'FRAUD_DETECTED' WHERE "reason" ILIKE '%fraud%';
UPDATE "trade" SET "reason" = 'BOT_ITEMS_MISMATCHED' WHERE "reason" = 'Bot items mismatched';
UPDATE "trade" SET "reason" = 'USER_MISSING_ITEMS' WHERE "reason" = 'User missing required items';
UPDATE "trade" SET "reason" = 'BOT_MISSING_ITEMS' WHERE "reason" = 'Bot missing required items';
UPDATE "trade" SET "reason" = 'BOT_INVENTORY_UNAVAILABLE' WHERE "reason" = 'Bot inventory unavailable';

-- Clear any unmapped reason values so the cast succeeds
UPDATE "trade" SET "reason" = NULL WHERE "reason" IS NOT NULL AND "reason" NOT IN ('USER_CANCELLED', 'DECLINED_IN_GAME', 'PLAYER_LEFT', 'PARENT_TRADE_INACTIVE', 'FRAUD_DETECTED', 'BOT_ITEMS_MISMATCHED', 'USER_MISSING_ITEMS', 'BOT_MISSING_ITEMS', 'BOT_INVENTORY_UNAVAILABLE', 'BOT_TIMEOUT', 'TRADE_EXPIRED');

-- Cast reason column from String to TradeCancelReason enum
ALTER TABLE "trade" ALTER COLUMN "reason" TYPE "TradeCancelReason" USING "reason"::"TradeCancelReason";

-- Migrate TIMED_OUT trades to CANCELLED with appropriate reason
UPDATE "trade" SET "status" = 'CANCELLED', "reason" = 'TRADE_EXPIRED' WHERE "status" = 'TIMED_OUT' AND "reason" IS NULL;
UPDATE "trade" SET "status" = 'CANCELLED' WHERE "status" = 'TIMED_OUT';
UPDATE "bot_trade" SET "status" = 'CANCELLED' WHERE "status" = 'TIMED_OUT';

-- Recreate TradeStatus enum without TIMED_OUT
ALTER TYPE "TradeStatus" RENAME TO "TradeStatus_old";
CREATE TYPE "TradeStatus" AS ENUM ('IN_PROGRESS', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CANCELLED');
ALTER TABLE "trade" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "trade" ALTER COLUMN "status" TYPE TEXT USING "status"::text;
ALTER TABLE "trade" ALTER COLUMN "status" TYPE "TradeStatus" USING "status"::"TradeStatus";
ALTER TABLE "trade" ALTER COLUMN "status" SET DEFAULT 'IN_PROGRESS'::"TradeStatus";
DROP TYPE "TradeStatus_old";

-- Recreate BotTradeStatus enum without TIMED_OUT
ALTER TYPE "BotTradeStatus" RENAME TO "BotTradeStatus_old";
CREATE TYPE "BotTradeStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELLED');
ALTER TABLE "bot_trade" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "bot_trade" ALTER COLUMN "status" TYPE TEXT USING "status"::text;
ALTER TABLE "bot_trade" ALTER COLUMN "status" TYPE "BotTradeStatus" USING "status"::"BotTradeStatus";
ALTER TABLE "bot_trade" ALTER COLUMN "status" SET DEFAULT 'IN_PROGRESS'::"BotTradeStatus";
DROP TYPE "BotTradeStatus_old";

-- Rename reason column to cancel_reason
ALTER TABLE "trade" RENAME COLUMN "reason" TO "cancel_reason";
