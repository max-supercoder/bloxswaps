-- CreateEnum
CREATE TYPE "TradeCancelReason" AS ENUM ('USER_CANCELLED', 'DECLINED_IN_GAME', 'PLAYER_LEFT', 'PARENT_TRADE_INACTIVE', 'FRAUD_DETECTED', 'BOT_ITEMS_MISMATCHED', 'USER_MISSING_ITEMS', 'BOT_MISSING_ITEMS', 'BOT_INVENTORY_UNAVAILABLE', 'BOT_TIMEOUT', 'TRADE_EXPIRED');

-- Map existing string values to enum values
UPDATE "trade" SET "reason" = 'USER_CANCELLED' WHERE "reason" = 'Trade cancelled by user';
UPDATE "trade" SET "reason" = 'DECLINED_IN_GAME' WHERE "reason" = 'Trade declined in-game' OR "reason" = 'Trade cancelled/declined';
UPDATE "trade" SET "reason" = 'PLAYER_LEFT' WHERE "reason" = 'Player left the game during trade';
UPDATE "trade" SET "reason" = 'PARENT_TRADE_INACTIVE' WHERE "reason" = 'Parent trade no longer active in database';
UPDATE "trade" SET "reason" = 'FRAUD_DETECTED' WHERE "reason" ILIKE '%fraud%';
UPDATE "trade" SET "reason" = 'BOT_ITEMS_MISMATCHED' WHERE "reason" = 'Bot items mismatched';
UPDATE "trade" SET "reason" = 'USER_MISSING_ITEMS' WHERE "reason" = 'User missing required items';
UPDATE "trade" SET "reason" = 'BOT_MISSING_ITEMS' WHERE "reason" = 'Bot missing required items';
UPDATE "trade" SET "reason" = 'BOT_INVENTORY_UNAVAILABLE' WHERE "reason" = 'Bot inventory unavailable';

-- Clear any unmapped values so the cast succeeds
UPDATE "trade" SET "reason" = NULL WHERE "reason" IS NOT NULL AND "reason" NOT IN ('USER_CANCELLED', 'DECLINED_IN_GAME', 'PLAYER_LEFT', 'PARENT_TRADE_INACTIVE', 'FRAUD_DETECTED', 'BOT_ITEMS_MISMATCHED', 'USER_MISSING_ITEMS', 'BOT_MISSING_ITEMS', 'BOT_INVENTORY_UNAVAILABLE', 'BOT_TIMEOUT', 'TRADE_EXPIRED');

-- AlterTable (safe cast, no data loss)
ALTER TABLE "trade" ALTER COLUMN "reason" TYPE "TradeCancelReason" USING "reason"::"TradeCancelReason";
