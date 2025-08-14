

// ============================================================================
// MESSAGE GENERATION UTILITIES
// ============================================================================

import { BotAction, BotActionRequest, BotActionResponse, MessageData } from "../types.js";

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
  data?: MessageData
): BotActionRequest {
  return {
    messageId: generateMessageId(),
    botId: '', // Will be set by the sender
    type: 'bot_action',
    action,
    data,
    timestamp: Date.now(),
  };
}

/**
 * Create a bot action response message
 */
export function createBotActionResponse(
  originalMessage: BotActionRequest,
  success: boolean,
  responseData?: Record<string, unknown>,
  error?: string
): BotActionResponse {
  return {
    messageId: originalMessage.messageId,
    botId: originalMessage.botId,
    type: 'bot_action_response',
    success,
    data: {
      action: originalMessage.action,
      ...responseData,
    },
    error,
    timestamp: Date.now(),
  };
} 