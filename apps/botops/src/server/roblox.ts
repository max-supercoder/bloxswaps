import { RobloxApiError, RobloxClient } from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import { RouteError } from "./errors";

let client: RobloxClient | undefined;

/** Roblox phrases its own refusals better than we can, so its body is passed through untouched */
export const readRobloxErrorMessage = (error: unknown): string | null => {
  if (!(error instanceof RobloxApiError)) {
    return error instanceof Error ? error.message : null;
  }

  const { body } = error;

  if (typeof body === "string") return body.trim() ? body : null;
  if (body === null || typeof body !== "object") return null;

  if ("message" in body) return String(body.message);

  if ("errors" in body && Array.isArray(body.errors)) {
    const firstError = body.errors[0];
    if (
      firstError &&
      typeof firstError === "object" &&
      "message" in firstError
    ) {
      return String(firstError.message);
    }
  }

  return null;
};

// Always through our proxy — a datacenter IP hitting roblox.com directly gets the cookie flagged
export const getRobloxClient = (): RobloxClient => {
  const { PROXY_URL, PROXY_KEY } = env;
  if (!PROXY_URL || !PROXY_KEY) {
    throw new RouteError(
      "PROXY_URL and PROXY_KEY must be set before this console can reach Roblox",
      500,
    );
  }

  client ??= new RobloxClient({
    proxyUrl: PROXY_URL,
    proxyKey: PROXY_KEY,
  });
  return client;
};
