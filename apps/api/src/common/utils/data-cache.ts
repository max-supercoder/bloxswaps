import { Logger } from "@nestjs/common";
import { differenceInMilliseconds } from "date-fns";

type Fetcher<T> = () => Promise<T>;

export class DataCache<T> {
  private readonly logger = new Logger(DataCache.name);

  // The data that the cache contains
  private data: T | null = null;
  // Last cache refresh
  private lastRefresh: Date | null = null;
  // Time in ms after last refresh at which point cache is considered expired
  private ttlMs: number;
  // Function to fetch the data
  private fetcher: Fetcher<T>;
  // If true, then when retrieving data from the cache, return the stale data and trigger refresh
  // If false, wait for fresh data before returning data
  private staleWhileRefresh: boolean;
  // Active request for the cached data
  private activeRequest: Promise<T> | null = null;

  constructor(
    fetcher: Fetcher<T>,
    ttlMs: number,
    staleWhileRefresh: boolean = false,
  ) {
    this.fetcher = fetcher;
    this.ttlMs = ttlMs;
    this.staleWhileRefresh = staleWhileRefresh;
  }

  /**
   * Timestamp of the last successful cache refresh, or null if the cache has
   * never been populated.
   */
  get lastRefreshedAt(): Date | null {
    return this.lastRefresh;
  }

  /**
   * Get the data from the cache, returning a promise to be awaited that contains the data.
   * Will only refresh data if the old data is expired or there is no data currently in the cache.
   * If configured to return stale data while refreshing, will do so.
   */
  async get(): Promise<T> {
    const now = new Date();
    const isExpired =
      !this.lastRefresh ||
      differenceInMilliseconds(new Date(), this.lastRefresh) > this.ttlMs;

    // We have data, and it is not expired, return the data
    if (this.data && !isExpired) return this.data;

    // We have data, and it is expired, if we allow stale data to be returned while we refresh
    if (this.data && isExpired && this.staleWhileRefresh) {
      // Kick off a refresh if one isn't already happening
      if (!this.activeRequest)
        // Catch the error here to avoid unhandled promise rejection
        this.fetchAndRefresh(now).catch((err) =>
          this.logger.error("Failed to refresh cache", err),
        );
      // Return the current (stale) data
      return this.data;
    }

    // Otherwise, if we don't have data, or we have data but it is expired and must be refreshed before returning
    // Kick off a request if there isn't one happening, and return the active request  promise
    if (this.activeRequest) return this.activeRequest;
    this.activeRequest = this.fetchAndRefresh(now);
    return this.activeRequest;
  }

  /**
   * Manually refresh the data in the cache
   */
  async refresh(): Promise<T> {
    if (this.activeRequest) return this.activeRequest;
    this.activeRequest = this.fetchAndRefresh(new Date());
    return this.activeRequest;
  }

  /**
   * Fetch fresh data and overwrite the cache, bypassing the activeRequest dedupe.
   * Use when the resolved value must reflect mutations made just before this call —
   * e.g. publishing post-trade quantities, where a deduped refresh could return a
   * snapshot read before the caller's own mutation landed.
   */
  async forceRefresh(): Promise<T> {
    const requestTime = new Date();
    const data = await this.fetcher();
    // Watermark guard: a concurrent forceRefresh whose fetch started later may
    // have already written a fresher snapshot; don't clobber it with ours.
    if (!this.lastRefresh || requestTime > this.lastRefresh) {
      this.data = data;
      this.lastRefresh = requestTime;
    }
    return data;
  }

  /**
   * Fetch the data and refresh the cache
   */
  private async fetchAndRefresh(requestTime: Date): Promise<T> {
    try {
      this.data = await this.fetcher();
      this.lastRefresh = requestTime;
      return this.data;
      // Don't catch here to bubble database errors to caller if not allowing stale data to be returned while refreshing
    } finally {
      this.activeRequest = null;
    }
  }
}

/**
 * A registry of per-key DataCaches sharing the same TTL and stale-while-refresh
 * policy. The fetcher is a function of the key, set once at construction —
 * preventing the footgun of accidentally capturing other call-site state in a
 * per-call closure that only the first call would lock in.
 */
export class KeyedDataCache<T> {
  private caches = new Map<string, DataCache<T>>();

  constructor(
    private readonly fetcher: (key: string) => Promise<T>,
    private readonly ttlMs: number,
    private readonly staleWhileRefresh: boolean = false,
  ) {}

  get(key: string): Promise<T> {
    let cache = this.caches.get(key);
    if (!cache) {
      cache = new DataCache(
        () => this.fetcher(key),
        this.ttlMs,
        this.staleWhileRefresh,
      );
      this.caches.set(key, cache);
    }
    return cache.get();
  }
}
