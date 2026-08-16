import { Injectable, Logger } from "@nestjs/common";
import { NotificationService } from "../notification/notification.service";
import { NOTIFICATION_PREFIXES } from "./constants/social.constants";

/**
 * Social-specific notification service
 * Provides consistent error handling and message formatting for social module notifications
 */
@Injectable()
export class SocialNotificationService {
  private readonly logger = new Logger(SocialNotificationService.name);

  constructor(private readonly notificationService: NotificationService) {}

  /**
   * Send a basic notification message
   * @param message The message to send
   */
  async sendNotification(message: string, webhookUrl?: string): Promise<void> {
    try {
      await this.notificationService.sendDiscordNotification(
        message,
        webhookUrl,
      );
    } catch (error) {
      this.logger.error("Failed to send Discord notification:", error);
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
    error: unknown,
    context?: Record<string, unknown>,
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
   * Send an alert notification for critical issues
   * @param message The alert message
   */
  async sendAlertNotification(
    message: string,
    webhookUrl?: string,
  ): Promise<void> {
    await this.sendNotification(
      `${NOTIFICATION_PREFIXES.alert} ${message}`,
      webhookUrl,
    );
  }
}
