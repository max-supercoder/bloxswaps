/**
 * Notification Service
 * Centralized service for sending Discord notifications with consistent error handling
 */

import { sendDiscordNotification } from "../../utils/notify.js";
import { NOTIFICATION_PREFIXES } from "../constants/index.js";

/**
 * Singleton service for handling all Discord notifications
 * Provides consistent error handling and message formatting
 */
export class NotificationService {
  private static instance: NotificationService;

  /**
   * Get the singleton instance
   */
  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Send a basic notification message
   * @param message The message to send
   */
  async sendNotification(message: string): Promise<void> {
    try {
      await sendDiscordNotification(message);
    } catch (error) {
      console.error("Failed to send Discord notification:", error);
    }
  }

  /**
   * Send an error notification with consistent formatting
   * @param operation The operation that failed
   * @param error The error that occurred
   * @param context Optional additional context
   */
  async sendErrorNotification(
    operation: string,
    error: any,
    context?: Record<string, any>,
  ): Promise<void> {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const contextStr = context ? ` Context: ${JSON.stringify(context)}` : "";
    await this.sendNotification(
      `${NOTIFICATION_PREFIXES.error} ${operation} failed: ${errorMsg}${contextStr}`,
    );
  }

  /**
   * Send a warning notification
   * @param message The warning message
   */
  async sendWarningNotification(message: string): Promise<void> {
    await this.sendNotification(`${NOTIFICATION_PREFIXES.warning} ${message}`);
  }

  /**
   * Send a success notification
   * @param message The success message
   */
  async sendSuccessNotification(message: string): Promise<void> {
    await this.sendNotification(`${NOTIFICATION_PREFIXES.success} ${message}`);
  }

  /**
   * Send an alert notification for critical issues
   * @param message The alert message
   */
  async sendAlertNotification(message: string): Promise<void> {
    await this.sendNotification(`${NOTIFICATION_PREFIXES.alert} ${message}`);
  }

  /**
   * Send an info notification
   * @param message The info message
   */
  async sendInfoNotification(message: string): Promise<void> {
    await this.sendNotification(`${NOTIFICATION_PREFIXES.info} ${message}`);
  }
}
