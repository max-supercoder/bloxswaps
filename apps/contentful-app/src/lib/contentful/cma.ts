import { env } from "@app/env";
import type { CmaEntry } from "./translate-blog.types";

const CMA_BASE = "https://api.contentful.com";

const cmaHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/vnd.contentful.management.v1+json",
});

const cmaUrl = (path: string) =>
  `${CMA_BASE}/spaces/${env.contentfulSpaceId}/environments/${env.contentfulEnvironment}${path}`;

// The CMA allows ~7 requests/second per organization — a budget shared with the
// Contentful web app and every other integration. A translation run makes
// hundreds of calls, so they go out one at a time with a floor between them
// rather than as a burst.
const MIN_INTERVAL_MS = 150;
const MAX_RATE_LIMIT_RETRIES = 5;
// Calls are serialised, so a stalled request holds up every one behind it.
const REQUEST_TIMEOUT_MS = 30_000;

export class CmaError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`CMA request failed: ${status} ${detail}`);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let queue: Promise<unknown> = Promise.resolve();
let lastSentAt = 0;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastSentAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastSentAt = Date.now();
    return task();
  });
  // The queue must survive a failed call, so it tracks the settled run.
  queue = run.catch(() => undefined);
  return run;
}

// Contentful says how long to back off for; fall back to exponential backoff
// when the header is missing.
const rateLimitDelay = (res: Response, attempt: number) => {
  const reset = Number(res.headers.get("x-contentful-ratelimit-reset"));
  return Number.isFinite(reset) && reset > 0
    ? reset * 1000
    : 2 ** attempt * 1000;
};

function cmaFetch<T = CmaEntry>(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  // Retrying inside the queued task keeps the whole queue paused while we wait
  // out a 429 — the limit is global, so letting the next call through would
  // just earn another one.
  return enqueue(async () => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { ...cmaHeaders(token), ...(init?.headers || {}) },
      });
      if (res.ok) return res.json() as Promise<T>;

      const detail = await res.text();
      if (res.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
        await sleep(rateLimitDelay(res, attempt));
        continue;
      }
      throw new CmaError(res.status, detail);
    }
  });
}

export const getEntry = (entryId: CmaEntry["sys"]["id"], token: string) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}`), token);

export const searchEntries = (query: Record<string, string>, token: string) =>
  cmaFetch<{ total: number; items: CmaEntry[] }>(
    cmaUrl(`/entries?${new URLSearchParams(query)}`),
    token,
  );

/**
 * Published versions of an entry, newest first — the same list Contentful's
 * Versions panel shows. Each carries the entry's full fields at publish time,
 * so the response is large; keep the limit tight.
 */
export const listSnapshots = (
  entryId: CmaEntry["sys"]["id"],
  limit: number,
  token: string,
) =>
  cmaFetch<{
    items: Array<{ sys: { createdAt: string }; snapshot: CmaEntry }>;
  }>(cmaUrl(`/entries/${entryId}/snapshots?limit=${limit}`), token);

export const createEntry = (
  contentTypeId: string,
  fields: Record<string, unknown>,
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl("/entries"), token, {
    method: "POST",
    headers: { "X-Contentful-Content-Type": contentTypeId },
    body: JSON.stringify({ fields }),
  });

export const updateEntry = (
  entryId: CmaEntry["sys"]["id"],
  version: CmaEntry["sys"]["version"],
  fields: Record<string, unknown>,
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}`), token, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(version) },
    body: JSON.stringify({ fields }),
  });

export const publishEntry = (
  entryId: CmaEntry["sys"]["id"],
  version: CmaEntry["sys"]["version"],
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}/published`), token, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(version) },
  });
