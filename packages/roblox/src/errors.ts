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

/** Why a call carrying a `.ROBLOSECURITY` failed, as far as the response can prove. */
export type RobloxFailureKind =
  // Roblox refused the identity itself — rotating to another cookie is the correct response
  | "rejected"
  // A captcha stands between us and the call; the cookie is fine
  | "challenge"
  // Stale CSRF token, and the response hands back a fresh one. `request()` already replays these
  // once for `needsCsrf` calls, so reaching a caller means the replay did not help or was not tried.
  | "csrf"
  | "rate-limited"
  // Never reached Roblox, or Roblox broke: a socket error, a timeout, a 5xx
  | "transient"
  // A response we have no rule for. Callers must decide explicitly rather than assume.
  | "unknown";

/**
 * Classifies a failed authenticated call from STRUCTURE only — status and headers, never the body's
 * prose. Roblox's error copy is not ours and matching on it would put a third party's wording on the
 * path that decides whether a bot keeps its cookie.
 *
 * 403 is the reason this exists: Roblox answers a stale CSRF token, a captcha challenge, and a real
 * authorization failure all with 403, and the first two carry the same "Token Validation Failed"
 * message a dead 401 does. They are told apart by the response headers, not by the text — a CSRF
 * 403 returns `x-csrf-token`, a challenge 403 returns `rblx-challenge-id`/`-type`/`-metadata`.
 * Challenge is tested first because a challenge response can carry both.
 */
export function classifyRobloxFailure(error: unknown): RobloxFailureKind {
  if (!(error instanceof RobloxApiError)) return "transient";
  if (isRateLimited(error)) return "rate-limited";
  if (error.status >= 500) return "transient";
  if (error.status === 401) return "rejected";

  if (error.status === 403) {
    if (
      error.headers["rblx-challenge-type"] !== undefined ||
      error.headers["rblx-challenge-id"] !== undefined
    ) {
      return "challenge";
    }
    // Roblox returns the token to retry with, so this 403 is a round trip, not a refusal
    if (error.headers["x-csrf-token"] !== undefined) return "csrf";
  }

  return "unknown";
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
