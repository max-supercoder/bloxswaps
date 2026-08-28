-- Screen-reading bots refuse a leg naming an item they cannot tell from a
-- lookalike. That refusal was borrowing BOT_INVENTORY_UNAVAILABLE, which tells
-- the user the bot could not load its inventory - a different and untrue thing.
ALTER TYPE "TradeCancelReason" ADD VALUE IF NOT EXISTS 'BOT_CANNOT_IDENTIFY';
