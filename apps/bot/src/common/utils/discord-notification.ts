import axios from "axios";

const MAX_EMBED_DESCRIPTION_LENGTH = 4096;
const DEFAULT_EMBED_COLOR = 0x2f6feb;
const MAX_WEBHOOK_RETRIES = 5;
// Cap on an honoured retry-after. A Cloudflare 1015 ban answers 429 with retry-after: 3600, and the
// per-url queue is serial — uncapped, one banned webhook stalls every later post behind it for hours,
// including the trade-completed alert that is awaited inline on the settlement path.
const MAX_RETRY_AFTER_SECONDS = 60;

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
      await sleep(Math.min(retryAfter, MAX_RETRY_AFTER_SECONDS) * 1000);
    }
  }

  // Falling out of the loop meant "delivered" before, so a webhook that stayed rate-limited dropped
  // its payload and every caller's error handler saw success.
  throw new Error(
    `Discord webhook still rate-limited after ${MAX_WEBHOOK_RETRIES} attempts`,
  );
}

// Last send per dedupe key, hard-capped so a long-lived process can't accumulate keys forever.
const dedupedAt = new Map<string, number>();
const MAX_DEDUPE_KEYS = 5000;

// True the first time a key is seen, then false until `windowMs` passes. For poll-driven events —
// the same impersonator found by every lobby sweep — that otherwise bury the message that mattered.
export function isFirstInWindow(key: string, windowMs: number): boolean {
  const now = Date.now();
  const last = dedupedAt.get(key);
  if (last !== undefined && now - last < windowMs) return false;

  if (dedupedAt.size >= MAX_DEDUPE_KEYS) {
    for (const [seen, at] of dedupedAt)
      if (now - at >= windowMs) dedupedAt.delete(seen);
    // Nothing aged out, so evict oldest-first — Map iterates in insertion order. Drop to well under
    // the cap: evicting one per call would leave the map pinned at the cap, scanning it every time.
    for (const seen of dedupedAt.keys()) {
      if (dedupedAt.size <= MAX_DEDUPE_KEYS * 0.9) break;
      dedupedAt.delete(seen);
    }
  }

  // Delete before set: Map.set on an existing key keeps its ORIGINAL insertion position, so a key
  // refreshed here would otherwise stay at the head and be evicted ahead of genuinely older ones.
  dedupedAt.delete(key);
  dedupedAt.set(key, now);
  return true;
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

interface DiscordEmbed {
  description: string;
  color: number;
  author?: { name: string; icon_url?: string };
  timestamp: string;
}

function buildEmbed(
  message: string,
  { author, color }: WebhookEmbedOptions = {},
): DiscordEmbed {
  return {
    description:
      message.length > MAX_EMBED_DESCRIPTION_LENGTH
        ? `${message.slice(0, MAX_EMBED_DESCRIPTION_LENGTH - 3)}...`
        : message,
    color: color ?? DEFAULT_EMBED_COLOR,
    author,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Build the webhook body. With an attachment Discord wants multipart, with the embed carried
 * alongside it under payload_json — otherwise a plain JSON embed.
 */
export function buildWebhookPayload(
  message: string,
  { author, color, attachment }: WebhookEmbedOptions = {},
): FormData | { embeds: unknown[] } {
  const embeds = [buildEmbed(message, { author, color })];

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

// How long events to one webhook accumulate before they go out together.
const BATCH_WINDOW_MS = 2000;
// Discord accepts at most 10 embeds per message and 6000 characters across all of them.
const MAX_EMBEDS_PER_MESSAGE = 10;
const MAX_EMBED_CHARS_PER_MESSAGE = 6000;

const batches = new Map<string, DiscordEmbed[]>();

// Split into the fewest messages Discord will accept, honouring BOTH caps.
function packEmbeds(embeds: DiscordEmbed[]): DiscordEmbed[][] {
  const messages: DiscordEmbed[][] = [];
  let current: DiscordEmbed[] = [];
  let chars = 0;

  for (const embed of embeds) {
    const size = embed.description.length + (embed.author?.name.length ?? 0);
    if (
      current.length > 0 &&
      (current.length >= MAX_EMBEDS_PER_MESSAGE ||
        chars + size > MAX_EMBED_CHARS_PER_MESSAGE)
    ) {
      messages.push(current);
      current = [];
      chars = 0;
    }
    current.push(embed);
    chars += size;
  }

  if (current.length > 0) messages.push(current);
  return messages;
}

async function flushWebhookBatch(url: string): Promise<void> {
  const batch = batches.get(url);
  if (!batch) return;

  batches.delete(url);
  await Promise.all(
    packEmbeds(batch).map((embeds) =>
      enqueueWebhookPost(url, { embeds }).catch((error: unknown) =>
        // The direct path logs its failures; without this a broken webhook would drop every batched
        // alert silently, and `void` on a rejecting promise is an unhandled rejection besides.
        console.error(
          "[discord-notification] Failed to send batched webhook:",
          error instanceof Error ? error.message : error,
        ),
      ),
    ),
  );
}

/** Deliver everything still inside its batch window, so a restart doesn't discard queued alerts. */
export async function flushAllWebhookBatches(): Promise<void> {
  await Promise.all([...batches.keys()].map(flushWebhookBatch));
}

/**
 * Coalesce events to one webhook into as few posts as Discord allows — a lobby sweep finds several
 * impersonators across several bots at once, and separate posts queue behind each other. Each event
 * keeps its own embed, so per-bot author and colour survive. Delivery is not awaited, so this is
 * for volume, never for a message the caller has to know landed.
 */
export function queueWebhookMessage(
  url: string,
  message: string,
  options?: Omit<WebhookEmbedOptions, "attachment">,
): void {
  const embed = buildEmbed(message, options);
  const existing = batches.get(url);
  if (existing) {
    existing.push(embed);
    return;
  }

  batches.set(url, [embed]);
  setTimeout(() => void flushWebhookBatch(url), BATCH_WINDOW_MS);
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
