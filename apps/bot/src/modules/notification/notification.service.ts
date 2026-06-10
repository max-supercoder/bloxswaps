import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { enqueueWebhookPost } from "../../common/utils/discord-notification";

const MAX_EMBED_DESCRIPTION_LENGTH = 4096;
const DEFAULT_EMBED_COLOR = 0x2f6feb;

@Injectable()
export class NotificationService {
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
  ): Promise<void> {
    const url = webhookUrl || this.webhookUrl;
    if (!url) {
      this.logger.log("Discord webhook URL not configured");
      return;
    }

    try {
      const description =
        message.length > MAX_EMBED_DESCRIPTION_LENGTH
          ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
          : message;

      await enqueueWebhookPost(url, {
        embeds: [
          {
            description,
            color: DEFAULT_EMBED_COLOR,
            timestamp: new Date().toISOString(),
          },
        ],
      });
    } catch (error) {
      this.logger.error(
        "Failed to send Discord notification:",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }

  async sendBotNotification(
    bot: { name: string; image?: string | null },
    description: string,
    webhookUrl?: string,
    color?: number,
  ): Promise<void> {
    const url = webhookUrl || this.webhookUrl;
    if (!url) return;

    try {
      const truncated =
        description.length > MAX_EMBED_DESCRIPTION_LENGTH
          ? `${description.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
          : description;

      await enqueueWebhookPost(url, {
        embeds: [
          {
            description: truncated,
            color: color ?? DEFAULT_EMBED_COLOR,
            author: {
              name: bot.name,
              icon_url: bot.image ?? undefined,
            },
            timestamp: new Date().toISOString(),
          },
        ],
      });
    } catch (error) {
      this.logger.error(
        "Failed to send Discord notification:",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }
}
