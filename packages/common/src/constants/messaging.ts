// Message templates the bot sends to users in-game, and the wire values that select them.
// Promoted verbatim from apps/bot/src/constants/messaging.constants.ts so botops can preview
// exactly what the bot sends. LEVEL_REQUIREMENT and THANK_YOU carry typos that are live in
// production chat today — correcting them is a product change, not a refactor. Leave them.
// The bot's ANTI_CENSORSHIP_VARIATIONS stays in apps/bot: it mutates the text at send time and
// no other workspace needs it.

export const MESSAGE_TEMPLATES = {
  INVENTORY_COMPLETE: "Hi %s | your inventory import has been completed",
  TRADE_CANCELLED: "Hi %s | your trade has been cancelled",
  EXTRA_ITEMS: "Hi %s | Please remove: %s",
  LEVEL_REQUIREMENT: "Hi %s | Please level up to 10 unlock trade",
  TRADE_REQUEST: "Hi %s | Please send me a trade request until I accept it",
  THANK_YOU: "Hi %s | Thanks you for using BloxSwaps!",
  ITEMS_NEEDED: "Hi %s | Items needed: %s",
  MISSING_ITEMS: "Hi %s | You don't have the required items: %s",
  BOT_BUSY:
    "Hi %s | I'm busy with another trade, please send me a trade request in a few minutes",
  CHAT_MESSAGE: "Hi %s | %s",
  GENERAL_MESSAGE: "%s %s",
} as const;

export const MESSAGE_TYPES = {
  INVENTORY_COMPLETE: "inventory_complete",
  TRADE_CANCELLED: "trade_cancelled",
  EXTRA_ITEMS: "extra_items",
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
