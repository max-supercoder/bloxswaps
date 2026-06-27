import axios from "axios";

const MAX_EMBED_DESCRIPTION_LENGTH = 4096;
const DEFAULT_EMBED_COLOR = 0x2f6feb;
const MAX_WEBHOOK_RETRIES = 5;

// Discord rate-limits per webhook, so posts to the same url run one at a time
// and back off on 429 — otherwise bursts get rate-limited and silently dropped.
const webhookQueues = new Map<string, Promise<void>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postWithRetry(url: string, payload: unknown): Promise<void> {
  for (let attempt = 0; attempt < MAX_WEBHOOK_RETRIES; attempt++) {
    try {
      await axios.post(url, payload);
      return;
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 429)
        throw error;
      const retryAfter = Number(error.response.headers["retry-after"]) || 1;
      await sleep(retryAfter * 1000);
    }
  }
}

/**
 * Queue a Discord webhook POST. Posts to the same webhook run serially and back
 * off on 429 so high-volume events still get delivered instead of dropped.
 */
export function enqueueWebhookPost(
  url: string,
  payload: unknown,
): Promise<void> {
  const prev = webhookQueues.get(url) ?? Promise.resolve();
  const next = prev.then(() => postWithRetry(url, payload));
  webhookQueues.set(
    url,
    next.catch(() => {}),
  );
  return next;
}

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

  const description =
    message.length > MAX_EMBED_DESCRIPTION_LENGTH
      ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
      : message;

  try {
    await enqueueWebhookPost(webhookUrl, {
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
