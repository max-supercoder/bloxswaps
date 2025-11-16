/**
 * Messaging Constants - Centralized message templates and anti-censorship variations
 */

export const MESSAGE_TEMPLATES = {
  INVENTORY_COMPLETE: "Hi %s | your inventory import has been completed",
  TRADE_CANCELLED: "Hi %s | your trade has been cancelled",
  EXTRA_ITEMS: "Hi %s | Please only add the exact items requested in the trade.",
  LEVEL_REQUIREMENT: "Hi %s | Please level up to 10 unlock trade",
  TRADE_REQUEST: "Hi %s | Please send me a trade request until I accept it",
  THANK_YOU: "Hi %s | Thanks you for using BloxSwaps!",
  ITEMS_NEEDED: "Hi %s | Items needed: %s",
  MISSING_ITEMS: "Hi %s | You don't have the required items: %s",
  BOT_BUSY: "Hi %s | I'm busy with another trade, please send me a trade request in a few minutes",
  CHAT_MESSAGE: "Hi %s | %s",
  NEEDED_ITEMS: "Hi %s | Items needed: %s",
  GENERAL_MESSAGE: "%s %s",
} as const;

export const ANTI_CENSORSHIP_VARIATIONS = {
  ["Hi"]: ["H.i", "Hey", "To", "T.o"],
  ["your"]: ["your", "ur", "yr"],
  ["has been"]: ["has been", "is", "was"],
  ["Please"]: ["Please", "Pls", "Plz"],
  ["Thanks"]: ["Thanks", "Thx", "Thank you"],
} as const;

export const MESSAGE_TYPES = {
  INVENTORY_COMPLETE: "inventory_complete",
  TRADE_CANCELLED: "trade_cancelled",
  EXTRA_ITEMS: "extra_items",
  NEEDED_ITEMS: "needed_items",
  LEVEL_REQUIREMENT: "level_requirement",
  TRADE_REQUEST: "trade_request",
  THANK_YOU: "thank_you",
  ITEMS_NEEDED: "items_needed",
  MISSING_ITEMS: "missing_items",
  BOT_BUSY: "bot_busy",
  CHAT_MESSAGE: "chat_message",
  GENERAL_MESSAGE: "general_message",
} as const;

export type MessageType = (typeof MESSAGE_TYPES)[keyof typeof MESSAGE_TYPES];
