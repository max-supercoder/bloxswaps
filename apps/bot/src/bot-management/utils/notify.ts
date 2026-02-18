import axios from "axios";
import { discordConfig } from "../../config/index.js";

// eslint-disable-next-line turbo/no-undeclared-env-vars
const DISCORD_WEBHOOK_URL = discordConfig.webhookUrl;
const MAX_EMBED_DESCRIPTION_LENGTH = 4096;
const DEFAULT_EMBED_COLOR = 0x2f6feb;
/**
 * Send notification to Discord webhook
 * @param message Message to send
 */
export async function sendDiscordNotification(message: string, webhookUrl?: string): Promise<void> {
  const url = webhookUrl || DISCORD_WEBHOOK_URL;
  if (!url) {
    console.log("Discord webhook URL not configured");
    return;
  }

  try {
    const description =
      message.length > MAX_EMBED_DESCRIPTION_LENGTH
        ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
        : message;

    await axios.post(url, {
      embeds: [
        {
          description,
          color: DEFAULT_EMBED_COLOR,
          timestamp: new Date().toISOString(),
        },
      ],
    });
  } catch (error) {
    console.error(
      "Failed to send Discord notification:",
      error instanceof Error ? error.message : "Unknown error",
    );
  }
}
