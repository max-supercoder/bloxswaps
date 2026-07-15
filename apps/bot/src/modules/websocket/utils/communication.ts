// ============================================================================
// MESSAGE GENERATION UTILITIES
// ============================================================================

import type { Bot } from "@bloxswaps/database";
import type {
  BotAction,
  BotActionRequest,
  MessageData,
} from "../websocket.types";

/**
 * Generate a unique message ID for WebSocket communication
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Create a bot action request message
 *
 * @param action - The bot action to perform
 * @param botId - The bot ID
 * @param data - Action-specific data
 */
export function createBotActionRequest(
  action: BotAction,
  botId: Bot["id"],
  data?: MessageData,
): BotActionRequest {
  return {
    messageId: generateMessageId(),
    type: "bot_action",
    botId,
    action,
    data,
    timestamp: Date.now(),
  };
}
