import {
  ANTI_CENSORSHIP_VARIATIONS,
  MESSAGE_TEMPLATES,
  MESSAGE_TYPES,
  MessageType,
} from "../../constants/messaging.constants.js";

/**
 * Messaging Service - Handles message decision logic and anti-censorship variations
 */
export class MessagingService {
  private static instance: MessagingService | null = null;

  /**
   * Get the MessagingService instance
   */
  public static getInstance(): MessagingService {
    if (!MessagingService.instance) {
      MessagingService.instance = new MessagingService();
    }
    return MessagingService.instance;
  }

  /**
   * Apply anti-censorship variations to message
   * @param message - The original message
   * @returns The message with applied variations
   */
  private applyMessageVariations(message: string): string {
    // Get variation keys and shuffle them
    const keys = Object.keys(ANTI_CENSORSHIP_VARIATIONS);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }

    // Apply 1-2 random variations
    const numChanges = Math.floor(Math.random() * 2) + 1;
    for (let i = 0; i < Math.min(numChanges, keys.length); i++) {
      const key = keys[i];
      if (message.includes(key)) {
        const options = ANTI_CENSORSHIP_VARIATIONS[key as keyof typeof ANTI_CENSORSHIP_VARIATIONS];
        const replacement = options[Math.floor(Math.random() * options.length)];
        message = message.replace(key, replacement);
      }
    }

    return message;
  }

  /**
   * Generate a message based on type and parameters
   * @param messageType - The type of message to generate
   * @param playerName - The player name to include in the message
   * @param extraData - Optional extra data for messages that need it
   * @returns The formatted message with anti-censorship variations
   */
  public generateMessage(messageType: MessageType, playerName: string, extraData?: string): string {
    if (!playerName) {
      throw new Error(`No player name provided for message type: ${messageType}`);
    }

    // Ensure player name is always lowercase
    playerName = playerName.toLowerCase();

    const template = MESSAGE_TEMPLATES[messageType.toUpperCase() as keyof typeof MESSAGE_TEMPLATES];
    if (!template) {
      throw new Error(`Unknown message type: ${messageType}`);
    }

    // Apply variations and format message
    let message = this.applyMessageVariations(template);
    if (extraData) {
      // For messages with extraData, replace placeholders in correct order
      // Split by %s and join with values
      const parts = message.split("%s");
      if (parts.length >= 3) {
        message = parts[0] + playerName + parts[1] + extraData + parts[2];
      } else if (parts.length === 2) {
        message = parts[0] + playerName + parts[1];
      }
    } else {
      message = message.replace("%s", playerName);
    }

    return message;
  }

  /**
   * Get available message types
   * @returns Array of available message types
   */
  public getAvailableMessageTypes(): MessageType[] {
    return Object.values(MESSAGE_TYPES);
  }
}

// Export singleton instance
export const getMessagingService = (): MessagingService => MessagingService.getInstance();
