import { MAX_RATE_LIMIT_RESET_SECONDS } from "./constants";

interface RobloxErrorBody {
  errors?: Array<{ message?: string }>;
  error?: string;
}

function extractMessage(body: unknown): string {
  if (typeof body === "string") return body;
  if (body && typeof body === "object") {
    const { errors, error } = body as RobloxErrorBody;
    if (errors?.[0]?.message) return errors[0].message;
    if (error) return error;
  }
  try {
    // JSON.stringify(undefined) returns undefined; circular refs throw.
    return JSON.stringify(body) ?? String(body);
  } catch {
    return String(body);
  }
}

export class RobloxApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  // Kept so 429 handlers can honour x-ratelimit-reset instead of guessing a backoff.
  readonly headers: Record<string, unknown>;

  constructor(
    status: number,
    body: unknown,
    headers: Record<string, unknown> = {},
  ) {
    super(`Roblox API ${status}: ${extractMessage(body)}`);
    this.name = "RobloxApiError";
    this.status = status;
    this.body = body;
    this.headers = headers;
  }
}

// Rate-limit headers arrive comma-joined — the endpoint's bucket plus the global one (e.g. "40, 0").
function headerNumbers(error: RobloxApiError, name: string): number[] {
  return String(error.headers[name] ?? "")
    .split(",")
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((value) => Number.isFinite(value));
}

/**
 * Only the gateway's throttle marker means we were actually rate limited. `x-ratelimit-remaining: 0`
 * does NOT: it rides along on served responses too (it's the budget left *after* this call), so a real
 * 400 like "friend request already exists" carries it while having been processed normally.
 */
export function isRateLimited(error: RobloxApiError): boolean {
  if (error.status === 429) return true;
  return String(error.headers["x-envoy-ratelimited"]) === "true";
}

// Take the longest window, so the global bucket's "0" never shortens a real endpoint backoff.
export function rateLimitResetMs(
  error: RobloxApiError,
  maxSeconds = MAX_RATE_LIMIT_RESET_SECONDS,
): number {
  const seconds = headerNumbers(error, "x-ratelimit-reset");
  const longest = seconds.length > 0 ? Math.max(...seconds) : 0;
  return Math.min(Math.max(longest, 1), maxSeconds) * 1000;
}
