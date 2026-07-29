import type { BotCookieState } from "@bloxswaps/common";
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

  // The most recent evidence about a bot's cookies, from executeWithCookieRetry. Runtime-only, and
  // absent until an authenticated call has actually run — which the read model reports as unmeasured.
  private readonly cookieStates = new Map<
    Bot["id"],
    NonNullable<BotCookieState["state"]>
  >();
  private readonly cookieRejectedAt = new Map<Bot["id"], number>();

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
   * Get next cookie in rotation for an owner
   * @param owner Owner ID
   * @returns Next cookie in rotation or null if none available
   */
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
        const result = await operation(cookie);
        this.cookieStates.set(botId, "ok");
        return result;
      } catch (error) {
        // Only Roblox refusing the identity retires a cookie. A 429, a captcha, a stale CSRF token
        // or a 5xx says nothing about it, and retiring on those burned a bot's whole rotation on
        // conditions it would have recovered from. "unknown" still retires, so a response we have no
        // rule for behaves exactly as it did before — this split can only ever evict less, never more.
        const failure = classifyRobloxFailure(error);
        if (failure === "rejected") {
          this.cookieStates.set(botId, "rejected");
          this.cookieRejectedAt.set(botId, Date.now());
        }
        if (failure === "rejected" || failure === "unknown")
          this.removeCookie(botId, cookie.id);

        if (attempt === maxAttempts - 1) return null;
      }
    }

    return null;
  }

  /** The cookie half of the bot's ops read model. */
  cookieState(botId: Bot["id"]): BotCookieState {
    return {
      inRotation: this.ownerCookies.get(botId)?.length ?? 0,
      state: this.cookieStates.get(botId) ?? null,
      // Nothing in the system records when a .ROBLOSECURITY expires, so "expiring" is unprovable.
      expiresAt: null,
      last401At: this.cookieRejectedAt.get(botId) ?? null,
    };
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
