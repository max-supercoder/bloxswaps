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

export interface DiscordAttachment {
  filename: string;
  content: string;
}

export interface WebhookEmbedOptions {
  author?: { name: string; icon_url?: string };
  color?: number;
  attachment?: DiscordAttachment;
}

/**
 * Build the webhook body. With an attachment Discord wants multipart, with the embed carried
 * alongside it under payload_json — otherwise a plain JSON embed.
 */
export function buildWebhookPayload(
  message: string,
  { author, color, attachment }: WebhookEmbedOptions = {},
): FormData | { embeds: unknown[] } {
  const description =
    message.length > MAX_EMBED_DESCRIPTION_LENGTH
      ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
      : message;

  const embeds = [
    {
      description,
      color: color ?? DEFAULT_EMBED_COLOR,
      author,
      timestamp: new Date().toISOString(),
    },
  ];

  if (!attachment) return { embeds };

  const form = new FormData();
  form.append("payload_json", JSON.stringify({ embeds }));
  form.append(
    "files[0]",
    new Blob([attachment.content], { type: "text/plain" }),
    attachment.filename,
  );

  return form;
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

  try {
    await enqueueWebhookPost(webhookUrl, buildWebhookPayload(message));
  } catch (error) {
    console.error(
      "[discord-notification] Failed to send webhook:",
      error instanceof Error ? error.message : error,
    );
  }
}
