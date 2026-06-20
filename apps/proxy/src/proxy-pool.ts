import crypto from "node:crypto";
import axios from "axios";

export interface WebshareProxy {
  id: string;
  username: string;
  password: string;
  proxy_address: string;
  port: number;
  valid: boolean;
  last_verification: string;
  country_code: string;
  city_name: string;
  asn_name: string;
  asn_number: number;
  high_country_confidence: boolean;
  created_at: string;
}

interface WebshareApiResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: WebshareProxy[];
}

interface StickySession {
  proxy: WebshareProxy;
  createdAt: number;
  lastUsed: number;
  requestCount: number;
  hit429Count: number;
  lastUrl?: string;
}

// --- Pool state ---
const WEBSHARE_API_TOKEN = process.env.WEBSHARE_API_TOKEN;
// Webshare backbone gateway — a stable hostname that survives proxy-IP replacement.
// We connect to p.webshare.io:<slot port> instead of the raw exit IP, so a refreshed/rotated
// list never strands us on a dead address; Webshare swaps the residential IP behind each
// slot (identified by its port) transparently.
const BACKBONE_PROXY_HOST = "p.webshare.io";
const PROXY_REFRESH_INTERVAL_MS = Number(
  process.env.PROXY_REFRESH_INTERVAL || 5 * 60 * 1000,
);
const DEFAULT_PROXY_COUNTRY = process.env.PROXY_COUNTRY;

let proxyPool: WebshareProxy[] = [];
// Random start so the cookie↔IP assignment order isn't deterministic across boots —
// makes it harder to correlate fresh-session bots to a predictable IP rotation.
let roundRobinIndex = Math.floor(Math.random() * 1000);
let proxyRefreshTimer: ReturnType<typeof setInterval> | null = null;

// --- Session state ---
const SESSION_TTL_MS = 10 * 60 * 1000;
const sessionMap = new Map<string, StickySession>();
let sessionCleanupTimer: ReturnType<typeof setInterval> | null = null;

// --- Failure tracking ---
const FAILURE_THRESHOLD = 3;
// Dead proxies are likely just rate-limited upstream — revive them after a cooldown.
const DEAD_PROXY_COOLDOWN_MS = 5 * 60 * 1000;
// Keyed by backbone slot port, not the exit IP — the port identifies a slot stably across
// IP replacement, so a slot stays marked dead even after Webshare swaps its IP. We key on
// port because it's the slot id the axios proxy object already carries (host/port/auth).
const failureMap = new Map<WebshareProxy["port"], number>();
const deadMap = new Map<WebshareProxy["port"], number>();
let onProxyDead: ((deadCount: number) => void) | null = null;
let deadCleanupTimer: ReturnType<typeof setInterval> | null = null;

function isDead(slot: WebshareProxy["port"]): boolean {
  const deadAt = deadMap.get(slot);
  if (deadAt === undefined) return false;
  if (Date.now() - deadAt >= DEAD_PROXY_COOLDOWN_MS) {
    deadMap.delete(slot);
    failureMap.delete(slot);
    return false;
  }
  return true;
}

function reviveExpiredDeadProxies(): void {
  const now = Date.now();
  for (const [slot, deadAt] of deadMap) {
    if (now - deadAt >= DEAD_PROXY_COOLDOWN_MS) {
      deadMap.delete(slot);
      failureMap.delete(slot);
      console.log(`[Pool] Proxy ${slot} revived after cooldown.`);
    }
  }
}

let requestCount = 0;

export function getRequestCount() {
  return requestCount;
}

export function incrementRequestCount() {
  requestCount++;
}

function cleanStaleSessions() {
  const now = Date.now();
  for (const [key, session] of sessionMap)
    if (now - session.lastUsed > SESSION_TTL_MS) sessionMap.delete(key);
}

/**
 * Derives a session key from the cookie header.
 * Uses rbx-ip2 cookie value if present, otherwise hashes the full cookie string.
 */
export function getSessionKey(cookieHeader?: string): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(/(?:^|;\s*)rbx-ip2=([^;]*)/i);
  if (match) return match[1];
  return crypto
    .createHash("sha256")
    .update(cookieHeader)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Invalidates a sticky session so the next request gets a fresh proxy.
 */
export function invalidateSession(sessionKey: string) {
  sessionMap.delete(sessionKey);
}

export function trackSession429(sessionKey: string, url?: string) {
  const session = sessionMap.get(sessionKey);
  if (!session) return;
  session.hit429Count++;
  if (url) session.lastUrl = url;
}

async function fetchProxyList(): Promise<WebshareProxy[]> {
  if (!WEBSHARE_API_TOKEN) throw new Error("WEBSHARE_API_TOKEN is not set.");

  const allProxies: WebshareProxy[] = [];
  // mode=backbone — each result is a stable slot (port + "user-N") reachable via
  // BACKBONE_PROXY_HOST, rather than a raw exit IP that goes stale on replacement.
  let url: string | null =
    "https://proxy.webshare.io/api/v2/proxy/list/?mode=backbone&page=1&page_size=100";

  while (url) {
    try {
      const response: { data: WebshareApiResponse } = await axios.get(url, {
        headers: { Authorization: `Token ${WEBSHARE_API_TOKEN}` },
        timeout: 30000,
      });
      allProxies.push(...response.data.results);
      url = response.data.next;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error("Webshare API request failed:", {
          url,
          code: error.code,
          message: error.message,
          status: error.response?.status,
          statusText: error.response?.statusText,
          isAxiosError: true,
        });
      }
      throw error;
    }
  }

  const validProxies = allProxies.filter((p) => p.valid);
  console.log(
    `Fetched ${allProxies.length} proxies from Webshare API, ${validProxies.length} are valid.`,
  );
  return validProxies;
}

async function refreshProxyPool(): Promise<void> {
  try {
    const freshList = await fetchProxyList();
    if (freshList.length > 0) {
      proxyPool = freshList;
      roundRobinIndex = roundRobinIndex % proxyPool.length;
      console.log(
        `Proxy pool refreshed: ${proxyPool.length} proxies available.`,
      );
    } else {
      console.warn(
        "Webshare API returned zero valid proxies. Keeping existing pool.",
      );
    }
  } catch (error: unknown) {
    console.error(
      "Failed to refresh proxy pool:",
      error instanceof Error ? error.message : error,
    );
    if (proxyPool.length === 0)
      console.error("CRITICAL: No proxies available and refresh failed.");
  }
}

export async function initializeProxyPool(): Promise<void> {
  await refreshProxyPool();

  if (proxyPool.length === 0) {
    console.error("FATAL: Could not load any proxies on startup. Exiting.");
    process.exit(1);
  }

  proxyRefreshTimer = setInterval(refreshProxyPool, PROXY_REFRESH_INTERVAL_MS);
  sessionCleanupTimer = setInterval(cleanStaleSessions, 60000);
  deadCleanupTimer = setInterval(reviveExpiredDeadProxies, 60000);
  console.log(
    `Proxy refresh scheduled every ${PROXY_REFRESH_INTERVAL_MS / 1000}s. Dead-proxy cooldown: ${DEAD_PROXY_COOLDOWN_MS / 1000}s.`,
  );
}

export function getProxyCount() {
  return proxyPool.length;
}

/**
 * Returns the next proxy from the pool using round-robin rotation.
 * If a sessionKey is provided, pins the session to a single proxy IP.
 */
export function getNextProxy(countryCode?: string, sessionKey?: string) {
  if (proxyPool.length === 0)
    throw new Error("No proxies available in the pool.");

  if (sessionKey) {
    const existing = sessionMap.get(sessionKey);
    if (existing) {
      existing.lastUsed = Date.now();
      existing.requestCount++;
      return {
        protocol: "http" as const,
        host: BACKBONE_PROXY_HOST,
        port: existing.proxy.port,
        auth: {
          username: existing.proxy.username,
          password: existing.proxy.password,
        },
      };
    }
  }

  let candidates = proxyPool.filter((p) => !isDead(p.port));
  if (candidates.length === 0) {
    console.warn("[Pool] All proxies are dead. Using full pool as fallback.");
    candidates = proxyPool;
  }

  // When countryCode is explicitly empty (from "all"), use entire pool — no country filter
  const effectiveCountry =
    countryCode === "" ? undefined : countryCode || DEFAULT_PROXY_COUNTRY;
  if (effectiveCountry) {
    const cc = effectiveCountry.toUpperCase();
    const filtered = candidates.filter(
      (p) => p.country_code.toUpperCase() === cc,
    );
    if (filtered.length === 0)
      console.warn(
        `No live proxies found for country "${cc}". Falling back to all live proxies.`,
      );
    else candidates = filtered;
  }

  const proxy = candidates[roundRobinIndex % candidates.length];
  roundRobinIndex++;

  if (sessionKey) {
    const now = Date.now();
    sessionMap.set(sessionKey, {
      proxy,
      createdAt: now,
      lastUsed: now,
      requestCount: 1,
      hit429Count: 0,
    });
  }

  return {
    protocol: "http" as const,
    host: BACKBONE_PROXY_HOST,
    port: proxy.port,
    auth: { username: proxy.username, password: proxy.password },
  };
}

/**
 * Register a callback for when a proxy is marked dead.
 */
export function setOnProxyDead(callback: (deadCount: number) => void) {
  onProxyDead = callback;
}

/**
 * Increments failure count for a backbone slot. Marks it dead after FAILURE_THRESHOLD.
 */
export function markProxyFailure(slot: WebshareProxy["port"]): void {
  const count = (failureMap.get(slot) || 0) + 1;
  failureMap.set(slot, count);
  if (count >= FAILURE_THRESHOLD && !deadMap.has(slot)) {
    deadMap.set(slot, Date.now());
    console.log(
      `[Pool] Proxy ${slot} marked DEAD after ${count} consecutive failures (cooldown ${DEAD_PROXY_COOLDOWN_MS / 1000}s).`,
    );
    if (onProxyDead) onProxyDead(deadMap.size);
  }
}

/**
 * Resets failure count on successful request through a slot.
 */
export function markProxySuccess(slot: WebshareProxy["port"]): void {
  if (failureMap.has(slot)) failureMap.delete(slot);
  if (deadMap.has(slot)) deadMap.delete(slot);
}

/**
 * Returns full proxy details for all currently-dead slots (excludes any whose cooldown has expired).
 */
export function getDeadProxyDetails(): WebshareProxy[] {
  return proxyPool.filter((p) => isDead(p.port));
}

export function stopTimers() {
  if (proxyRefreshTimer) {
    clearInterval(proxyRefreshTimer);
    proxyRefreshTimer = null;
  }
  if (sessionCleanupTimer) {
    clearInterval(sessionCleanupTimer);
    sessionCleanupTimer = null;
  }
  if (deadCleanupTimer) {
    clearInterval(deadCleanupTimer);
    deadCleanupTimer = null;
  }
}
