import type { User } from "@bloxswaps/database";
import { env } from "@web/env.mts";

// Roblox rarely renames accounts, and stale chrome is harmless — cache hard.
const ONE_DAY_SECONDS = 86400;
// This call blocks the page render, so it fails fast — the id is an acceptable stand-in for a name.
const NAME_LOOKUP_TIMEOUT_MS = 5000;

const asName = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : null;

// Server-only (reads server env). Resolves an id to a name for page chrome that renders before the
// client query does — the title and breadcrumb, which only have the id from the route.
// Names are public Roblox data, so this is unaffected by the BloxSwaps publicProfile setting.
// Always via the proxy: a direct *.roblox.com call from our IPs gets flagged.
export async function getRobloxDisplayNameCached(
  robloxUserId: User["robloxUserId"],
): Promise<string | null> {
  try {
    const response = await fetch(
      `${env.ROBLOX_PROXY_URL}/v1/users/${robloxUserId}`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "users.roblox.com",
          "x-country": "ca",
        },
        next: { revalidate: ONE_DAY_SECONDS },
        signal: AbortSignal.timeout(NAME_LOOKUP_TIMEOUT_MS),
      },
    );
    if (!response.ok) return null;

    const user = (await response.json()) as Record<string, unknown>;
    return asName(user.displayName) ?? asName(user.name);
  } catch {
    return null;
  }
}
