import type { Bot } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { classifyRobloxFailure } from "@bloxswaps/roblox";
import { Injectable } from "@nestjs/common";
import { SOCIALS_CONFIG } from "./constants/social.constants";
import { CacheInstance } from "./social-cache.service";
import type { CookieInfo } from "./types/social.types";

/**
 * Enhanced Cookie Management System
 * Manages cookies with rotation, validation, and caching
 */
@Injectable()
export class CookieManagerService {
  private ownerCookies = new Map<Bot["id"], CookieInfo[]>();
  private currentIndexes = new Map<string, number>();
  private readonly validCookieCache = new CacheInstance<CookieInfo>(
    SOCIALS_CONFIG.cache.validCookies,
  );

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Add or update cookies for an owner
   * @param owner Owner ID
   * @param cookies Array of cookie information
   */
  addCookies(owner: string, cookies: CookieInfo[]): void {
    if (!this.ownerCookies.has(owner)) this.currentIndexes.set(owner, 0);
    this.ownerCookies.set(owner, cookies);
  }

  /**
   * Remove a failed cookie from rotation
   * @param owner Owner ID
   * @param cookieId Cookie ID to remove
   * @returns True if the cookie was found and removed
   */
  removeCookie(owner: string, cookieId: string): boolean {
    const cookies = this.ownerCookies.get(owner);
    if (!cookies) return false;

    const initialLength = cookies.length;
    const filteredCookies = cookies.filter((cookie) => cookie.id !== cookieId);

    if (filteredCookies.length < initialLength) {
      this.ownerCookies.set(owner, filteredCookies);

      // Reset index if needed
      const currentIndex = this.currentIndexes.get(owner) || 0;
      if (currentIndex >= filteredCookies.length)
        this.currentIndexes.set(owner, 0);

      // Clear from cache
      this.validCookieCache.delete(owner);

      return true;
    }

    return false;
  }

  /**
   * Get a valid cookie for a specific owner with caching
   * @param lobbyOwnerId Owner ID
   * @returns Valid cookie information or null if none available
   */
  async getValidCookie(lobbyOwnerId: string) {
    // Check cache first
    const cached = this.validCookieCache.get(lobbyOwnerId);
    if (cached) return cached;

    // Get all cookies from database
    const cookies = await this.prisma.botCookie.findMany({
      where: { botId: lobbyOwnerId },
      select: { id: true, cookie: true, botId: true },
    });

    if (cookies.length > 0) {
      // Add valid cookies to rotation
      this.addCookies(lobbyOwnerId, cookies);

      // Cache the first valid cookie
      const firstValid = cookies[0];
      this.validCookieCache.set(lobbyOwnerId, firstValid);

      return firstValid;
    }

    throw new Error(`No cookies found for owner ${lobbyOwnerId}`);
  }

  /**
   * Execute operation with cookie retry logic
   * @param botId Bot ID to get cookies for
   * @param operation Function that performs the operation with a cookie
   * @param maxAttempts Maximum number of different cookies to try
   * @returns Result of the operation or null if all attempts failed
   */
  async executeWithCookieRetry<T>(
    botId: Bot["id"],
    operation: (cookie: CookieInfo) => Promise<T>,
    maxAttempts = SOCIALS_CONFIG.retry.maxAttempts,
  ): Promise<T | null> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const cookie = await this.getValidCookie(botId);

      try {
        return await operation(cookie);
      } catch (error) {
        // Only a refused (or unclassified) identity retires a cookie — a 429, captcha, CSRF or 5xx
        // says nothing about it, and retiring on those burned a bot's whole rotation.
        const failure = classifyRobloxFailure(error);
        if (failure === "rejected" || failure === "unknown")
          this.removeCookie(botId, cookie.id);

        if (attempt === maxAttempts - 1) return null;
      }
    }

    return null;
  }

  /**
   * Clear all cached cookies for an owner
   * @param owner Owner ID
   */
  clearCache(owner: string): void {
    this.validCookieCache.delete(owner);
    this.ownerCookies.delete(owner);
    this.currentIndexes.delete(owner);
  }
}
