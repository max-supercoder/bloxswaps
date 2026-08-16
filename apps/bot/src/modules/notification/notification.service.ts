import type { Bot } from "@bloxswaps/database";
import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  buildWebhookPayload,
  type DiscordAttachment,
  enqueueWebhookPost,
  flushAllWebhookBatches,
  queueWebhookMessage,
} from "../../common/utils/discord-notification";

@Injectable()
export class NotificationService implements OnApplicationShutdown {
  private readonly logger = new Logger(NotificationService.name);
  private readonly webhookUrl: string | undefined;

  constructor(private readonly configService: ConfigService) {
    this.webhookUrl = this.configService.get<string>("DISCORD_WEBHOOK_URL");
  }

  /**
   * Send notification to Discord webhook
   * @param message Message to send
   * @param webhookUrl Optional override webhook URL
   */
  async sendDiscordNotification(
    message: string,
    webhookUrl?: string,
    attachment?: DiscordAttachment,
  ): Promise<void> {
    const url = webhookUrl || this.webhookUrl;
    if (!url) {
      this.logger.log("Discord webhook URL not configured");
      return;
    }

    try {
      await enqueueWebhookPost(
        url,
        buildWebhookPayload(message, { attachment }),
      );
    } catch (error) {
      this.logger.error(
        "Failed to send Discord notification:",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }

  // A restart lands inside the batch window often enough to matter — pm2 restarts are how this
  // fleet is operated — so drain what is queued instead of discarding it.
  async onApplicationShutdown(): Promise<void> {
    await flushAllWebhookBatches();
  }

  // Batched sibling of sendDiscordNotification for high-volume events. Delivery is not awaited.
  queueDiscordNotification(message: string, webhookUrl?: string): void {
    const url = webhookUrl || this.webhookUrl;
    if (!url) return;

    queueWebhookMessage(url, message);
  }

  // Batched sibling of sendBotNotification — the bot's author card rides its own embed.
  queueBotNotification(
    bot: Pick<Bot, "name" | "image">,
    description: string,
    webhookUrl?: string,
    color?: number,
  ): void {
    const url = webhookUrl || this.webhookUrl;
    if (!url) return;

    queueWebhookMessage(url, description, {
      color,
      author: { name: bot.name, icon_url: bot.image ?? undefined },
    });
  }

  async sendBotNotification(
    bot: Pick<Bot, "name" | "image">,
    description: string,
    webhookUrl?: string,
    color?: number,
  ): Promise<void> {
    const url = webhookUrl || this.webhookUrl;
    if (!url) return;

    try {
      await enqueueWebhookPost(
        url,
        buildWebhookPayload(description, {
          color,
          author: { name: bot.name, icon_url: bot.image ?? undefined },
        }),
      );
    } catch (error) {
      this.logger.error(
        "Failed to send Discord notification:",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }
}
