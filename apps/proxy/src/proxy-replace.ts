import { sendProxyDeadAlert } from "./discord.js";
import { getDeadProxyDetails } from "./proxy-pool.js";

const ALERT_DEBOUNCE_MS = 30_000;

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export async function initReplacementTracker(): Promise<void> {
  // Monitoring only — auto-replacement is disabled.
}

/**
 * Called by proxy-pool when a proxy is marked dead.
 * Debounces alerts to avoid spamming Discord during burst failures.
 */
export function scheduleReplacement(deadCount: number): void {
  if (debounceTimer) return;

  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const dead = getDeadProxyDetails();
    if (dead.length === 0) return;
    const proxies = dead.map((p) => ({
      ip: p.proxy_address,
      port: p.port,
      country: p.country_code,
    }));
    void sendProxyDeadAlert(proxies, deadCount);
  }, ALERT_DEBOUNCE_MS);
}

export function getReplacementBudget() {
  return { dead: getDeadProxyDetails().length };
}
