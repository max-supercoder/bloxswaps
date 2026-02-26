import axios from 'axios';
import crypto from 'crypto';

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
  lastUsed: number;
}

// --- Pool state ---
const WEBSHARE_API_TOKEN = process.env.WEBSHARE_API_TOKEN || '';
const PROXY_REFRESH_INTERVAL_MS = Number(process.env.PROXY_REFRESH_INTERVAL || 5 * 60 * 1000);
const DEFAULT_PROXY_COUNTRY = process.env.PROXY_COUNTRY || 'CA';

let proxyPool: WebshareProxy[] = [];
let roundRobinIndex = 0;
let proxyRefreshTimer: ReturnType<typeof setInterval> | null = null;

// --- Session state ---
const SESSION_TTL_MS = 10 * 60 * 1000;
const sessionMap = new Map<string, StickySession>();
let sessionCleanupTimer: ReturnType<typeof setInterval> | null = null;

let requestCount = 0;

export function getRequestCount() {
  return requestCount;
}

export function incrementRequestCount() {
  requestCount++;
}

function cleanStaleSessions() {
  const now = Date.now();
  for (const [key, session] of sessionMap) {
    if (now - session.lastUsed > SESSION_TTL_MS) {
      sessionMap.delete(key);
    }
  }
}

/**
 * Derives a session key from the cookie header.
 * Uses rbx-ip2 cookie value if present, otherwise hashes the full cookie string.
 */
export function getSessionKey(cookieHeader?: string): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(/(?:^|;\s*)rbx-ip2=([^;]*)/i);
  if (match) return match[1];
  return crypto.createHash('sha256').update(cookieHeader).digest('hex').slice(0, 16);
}

/**
 * Invalidates a sticky session so the next request gets a fresh proxy.
 */
export function invalidateSession(sessionKey: string) {
  sessionMap.delete(sessionKey);
  console.log(`Sticky session ${sessionKey.slice(0, 8)}… invalidated due to 429`);
}

async function fetchProxyList(): Promise<WebshareProxy[]> {
  if (!WEBSHARE_API_TOKEN) {
    throw new Error('WEBSHARE_API_TOKEN is not set.');
  }

  console.log(`Fetching proxy list (token: ${WEBSHARE_API_TOKEN.slice(0, 6)}...)`);

  const allProxies: WebshareProxy[] = [];
  let url: string | null =
    'https://proxy.webshare.io/api/v2/proxy/list/?mode=direct&page=1&page_size=100';

  while (url) {
    try {
      const response: { data: WebshareApiResponse } = await axios.get(url, {
        headers: { Authorization: `Token ${WEBSHARE_API_TOKEN}` },
        timeout: 30000,
      });
      allProxies.push(...response.data.results);
      url = response.data.next;
    } catch (error: any) {
      console.error('Webshare API request failed:', {
        url,
        code: error.code,
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        isAxiosError: axios.isAxiosError(error),
      });
      throw error;
    }
  }

  const validProxies = allProxies.filter((p) => p.valid);
  console.log(
    `Fetched ${allProxies.length} proxies from Webshare API, ${validProxies.length} are valid.`
  );
  return validProxies;
}

async function refreshProxyPool(): Promise<void> {
  try {
    const freshList = await fetchProxyList();
    if (freshList.length > 0) {
      proxyPool = freshList;
      roundRobinIndex = roundRobinIndex % proxyPool.length;
      console.log(`Proxy pool refreshed: ${proxyPool.length} proxies available.`);
    } else {
      console.warn('Webshare API returned zero valid proxies. Keeping existing pool.');
    }
  } catch (error: any) {
    console.error('Failed to refresh proxy pool:', error.message);
    if (proxyPool.length === 0) {
      console.error('CRITICAL: No proxies available and refresh failed.');
    }
  }
}

export async function initializeProxyPool(): Promise<void> {
  await refreshProxyPool();

  if (proxyPool.length === 0) {
    console.error('FATAL: Could not load any proxies on startup. Exiting.');
    process.exit(1);
  }

  proxyRefreshTimer = setInterval(refreshProxyPool, PROXY_REFRESH_INTERVAL_MS);
  sessionCleanupTimer = setInterval(cleanStaleSessions, 60000);
  console.log(`Proxy refresh scheduled every ${PROXY_REFRESH_INTERVAL_MS / 1000}s.`);
}

export function getProxyCount() {
  return proxyPool.length;
}

/**
 * Returns the next proxy from the pool using round-robin rotation.
 * If a sessionKey is provided, pins the session to a single proxy IP.
 */
export function getNextProxy(countryCode?: string, sessionKey?: string) {
  if (proxyPool.length === 0) {
    throw new Error('No proxies available in the pool.');
  }

  if (sessionKey) {
    const existing = sessionMap.get(sessionKey);
    if (existing) {
      existing.lastUsed = Date.now();
      console.log(
        `Sticky session ${sessionKey.slice(0, 8)}… → proxy ${existing.proxy.proxy_address}:${existing.proxy.port} (${existing.proxy.country_code}) for request ${requestCount}`
      );
      return {
        protocol: 'http' as const,
        host: existing.proxy.proxy_address,
        port: existing.proxy.port,
        auth: { username: existing.proxy.username, password: existing.proxy.password },
      };
    }
  }

  let candidates = proxyPool;
  const effectiveCountry = countryCode && countryCode !== 'all' && countryCode !== ''
    ? countryCode
    : DEFAULT_PROXY_COUNTRY;
  if (effectiveCountry) {
    const cc = effectiveCountry.toUpperCase();
    candidates = proxyPool.filter((p) => p.country_code.toUpperCase() === cc);
    if (candidates.length === 0) {
      console.warn(`No proxies found for country "${cc}". Falling back to full pool.`);
      candidates = proxyPool;
    }
  }

  const index = roundRobinIndex % candidates.length;
  roundRobinIndex++;
  const proxy = candidates[index];

  if (sessionKey) {
    sessionMap.set(sessionKey, { proxy, lastUsed: Date.now() });
    console.log(
      `New sticky session ${sessionKey.slice(0, 8)}… → proxy ${proxy.proxy_address}:${proxy.port} (${proxy.country_code}) for request ${requestCount}`
    );
  } else {
    console.log(
      `Using proxy ${proxy.proxy_address}:${proxy.port} (${proxy.country_code}) for request ${requestCount}`
    );
  }

  return {
    protocol: 'http' as const,
    host: proxy.proxy_address,
    port: proxy.port,
    auth: { username: proxy.username, password: proxy.password },
  };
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
}
