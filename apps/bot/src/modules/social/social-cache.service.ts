import { Injectable } from "@nestjs/common";

/**
 * Cache entry with timestamp
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/**
 * Generic cache manager with TTL support
 * Automatically expires entries based on their age
 *
 * Note: This is not a singleton; it is created per use-case via factory method
 * or injected where a single shared instance is needed.
 */
@Injectable()
export class SocialCacheService {
  /**
   * Create a typed cache instance with a specific TTL
   * @param ttl Time to live in milliseconds
   */
  createCache<T>(ttl: number): CacheInstance<T> {
    return new CacheInstance<T>(ttl);
  }
}

/**
 * Generic cache instance with TTL support
 */
export class CacheInstance<T> {
  private cache = new Map<string, CacheEntry<T>>();

  /**
   * Create a new cache instance
   * @param ttl Time to live in milliseconds
   */
  constructor(private ttl: number) {}

  /**
   * Set a value in the cache
   * @param key Cache key
   * @param value Value to cache
   */
  set(key: string, value: T): void {
    this.cache.set(key, { data: value, timestamp: Date.now() });
  }

  /**
   * Get a value from the cache
   * @param key Cache key
   * @returns Cached value or null if not found or expired
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  /**
   * Delete a value from the cache
   * @param key Cache key
   * @returns True if the key existed and was deleted
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all entries from the cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Check if a key exists and is not expired
   * @param key Cache key
   * @returns True if the key exists and is not expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Get all keys in the cache (including expired ones)
   * @returns Array of all cache keys
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get the number of entries in the cache (including expired ones)
   * @returns Number of cache entries
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Clean up expired entries
   * @returns Number of entries removed
   */
  cleanup(): number {
    const now = Date.now();
    let removedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    return removedCount;
  }

  /**
   * Get cache statistics
   * @returns Object with cache statistics
   */
  getStats(): {
    totalEntries: number;
    expiredEntries: number;
    validEntries: number;
    ttl: number;
  } {
    const now = Date.now();
    let expiredCount = 0;
    let validCount = 0;

    for (const entry of this.cache.values()) {
      if (now - entry.timestamp > this.ttl) {
        expiredCount++;
      } else {
        validCount++;
      }
    }

    return {
      totalEntries: this.cache.size,
      expiredEntries: expiredCount,
      validEntries: validCount,
      ttl: this.ttl,
    };
  }
}
