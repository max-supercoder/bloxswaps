import { env } from "@app/env";
import type { Locale } from "@bloxswaps/common";

export interface BlogTarget {
  locale: Locale;
  slug: string;
}

const REVALIDATE_TIMEOUT_MS = 30_000;

/**
 * Cache revalidation must run inside the web app's Next.js process, so this
 * calls the web app's revalidate endpoint server-to-server. Failures are
 * surfaced to the caller — a translation that can't be made live is worth
 * reporting.
 */
export async function requestRevalidate(
  payload: { targets: BlogTarget[] } | { all: true },
): Promise<string[]> {
  const response = await fetch(env.webRevalidateUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      secret: env.revalidateSecret,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      `Revalidation failed (${response.status}): ${json?.message ?? response.statusText}`,
    );
  return json.revalidated ?? [];
}
