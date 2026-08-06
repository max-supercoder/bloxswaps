import { RobloxClient } from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import { RouteError } from "./errors";

let client: RobloxClient | undefined;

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
