// ============================================================================
// MESSAGE GENERATION UTILITIES
// ============================================================================

import { BotAction, BotActionRequest, MessageData } from "../types.js";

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
 * @param data - Action-specific data
 */
export function createBotActionRequest(
  action: BotAction,
  botId: string,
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
