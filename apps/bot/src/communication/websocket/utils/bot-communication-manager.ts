import { WebSocketMessage } from "../schemas/index.js";
import { Resolvable } from "./resolvable.js";

/**
 * Bot communication manager using Resolvable
 * Handles clean async communication between API and bots
 */
export class BotCommunicationManager {
  private static instance: BotCommunicationManager;
  private pendingOperations: Map<string, Resolvable> = new Map();

  private constructor() {
    // Private constructor for singleton pattern
  }

  static getInstance(): BotCommunicationManager {
    if (!BotCommunicationManager.instance) {
      BotCommunicationManager.instance = new BotCommunicationManager();
    }
    return BotCommunicationManager.instance;
  }

  /**
   * Handle response from bot
   * Uses messageId for WebSocket response tracking
   */
  handleResponse(messageId: string, response: WebSocketMessage): void {
    const resolvable = this.pendingOperations.get(messageId);
    if (resolvable && !resolvable.isResolved()) {
      resolvable.resolve(response);
    } else {
      // Only log warnings in development
      if (process.env.NODE_ENV === "development") {
        console.warn(`[BOT_COMM] No pending operation found for messageId: ${messageId}`);
      }
    }
  }

  /**
   * Handle error response from bot
   */
  handleError(messageId: string, error: any): void {
    const resolvable = this.pendingOperations.get(messageId);
    if (resolvable && !resolvable.isResolved()) {
      resolvable.reject(error);
    } else {
      // Only log warnings in development
      if (process.env.NODE_ENV === "development") {
        console.warn(`[BOT_COMM] No pending operation found for messageId: ${messageId}`);
      }
    }
  }

  /**
   * Clean up expired operations
   */
  cleanupExpiredOperations(): void {
    let removedCount = 0;
    for (const [messageId, resolvable] of this.pendingOperations.entries()) {
      if (resolvable.isResolved()) {
        this.pendingOperations.delete(messageId);
        resolvable.destroy();
        removedCount++;
      }
    }

    // Only log if there are many operations or in development
    if (
      removedCount > 0 ||
      (process.env.NODE_ENV === "development" && this.pendingOperations.size > 5)
    ) {
      console.log(
        `[BOT_COMM] Cleanup: removed ${removedCount}, remaining: ${this.pendingOperations.size}`,
      );
    }
  }

  /**
   * Get pending operations count
   */
  getPendingOperationsCount(): number {
    return this.pendingOperations.size;
  }

  /**
   * Add a pending operation (used by WebSocket manager)
   */
  addPendingOperation(messageId: string, resolvable: Resolvable): void {
    this.pendingOperations.set(messageId, resolvable);
  }

  /**
   * Remove a pending operation (used by WebSocket manager)
   */
  removePendingOperation(messageId: string): void {
    this.pendingOperations.delete(messageId);
  }
}

// Export singleton instance
export const botCommunicationManager = BotCommunicationManager.getInstance();
