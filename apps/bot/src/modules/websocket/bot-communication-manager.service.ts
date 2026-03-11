import { Injectable, Logger } from "@nestjs/common";
import type { Resolvable } from "./resolvable";
import type { WebSocketMessage } from "./schemas";

/**
 * Bot communication manager using Resolvable
 * Handles clean async communication between API and bots
 */
@Injectable()
export class BotCommunicationManagerService {
  private readonly logger = new Logger(BotCommunicationManagerService.name);
  private pendingOperations: Map<string, Resolvable> = new Map();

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
        this.logger.warn(
          `No pending operation found for messageId: ${messageId}`,
        );
      }
    }
  }

  /**
   * Handle error response from bot
   */
  handleError(messageId: string, error: unknown): void {
    const resolvable = this.pendingOperations.get(messageId);
    if (resolvable && !resolvable.isResolved()) {
      resolvable.reject(error);
    } else {
      // Only log warnings in development
      if (process.env.NODE_ENV === "development") {
        this.logger.warn(
          `No pending operation found for messageId: ${messageId}`,
        );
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
      (process.env.NODE_ENV === "development" &&
        this.pendingOperations.size > 5)
    ) {
      this.logger.log(
        `Cleanup: removed ${removedCount}, remaining: ${this.pendingOperations.size}`,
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
