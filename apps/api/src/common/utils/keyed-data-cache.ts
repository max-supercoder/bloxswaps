import { DataCache } from "./data-cache";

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

  /**
   * Drop a single key's cache, or the entire registry when no key is given.
   * The next get() rebuilds and fetches fresh. Use after a mutation invalidates
   * the underlying data — group edits affect both old and new members, so the
   * keyless form is the safe choice.
   */
  invalidate(key?: string): void {
    if (key === undefined) {
      this.caches.clear();
      return;
    }
    this.caches.delete(key);
  }
}
