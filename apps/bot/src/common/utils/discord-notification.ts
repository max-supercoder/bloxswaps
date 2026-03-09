import axios from "axios";

const MAX_EMBED_DESCRIPTION_LENGTH = 4096;
const DEFAULT_EMBED_COLOR = 0x2f6feb;

/**
 * Send a notification to a Discord webhook.
 * Standalone utility for non-injectable contexts (tasks, etc.).
 * For injectable services, use NotificationService instead.
 */
export async function sendDiscordNotification(
  message: string,
  webhookUrl?: string,
): Promise<void> {
  if (!webhookUrl) return;

  try {
    const description =
      message.length > MAX_EMBED_DESCRIPTION_LENGTH
        ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
        : message;

    await axios.post(webhookUrl, {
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
      "[discord-notification] Failed to send webhook:",
      error instanceof Error ? error.message : error,
    );
  }
}
