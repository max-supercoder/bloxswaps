/**
 * Cookie Manager Service
 * Handles cookie validation, rotation, and caching for bot authentication
 */

import noblox from 'noblox.js';
import type { CookieInfo } from '../types/index.js';
import { SOCIALS_CONFIG } from '../constants/index.js';
import { NotificationService, CacheManager } from '../utils/index.js';
import { BotManager } from '../../bot.manager.js';

/**
 * Enhanced Cookie Management System
 * Manages cookies with rotation, validation, and caching
 */
export class CookieManager {
  private ownerCookies = new Map<string, CookieInfo[]>();
  private currentIndexes = new Map<string, number>();
  private readonly notificationService = NotificationService.getInstance();
  private readonly validCookieCache = new CacheManager<CookieInfo>(SOCIALS_CONFIG.cache.validCookies);

  /**
   * Get database service lazily to avoid circular dependency
   */
  private getDb() {
    return BotManager.getInstance().db;
  }

  /**
   * Add or update cookies for an owner
   * @param owner Owner ID
   * @param cookies Array of cookie information
   */
  addCookies(owner: string, cookies: CookieInfo[]): void {
    if (!this.ownerCookies.has(owner)) {
      this.currentIndexes.set(owner, 0);
    }
    this.ownerCookies.set(owner, cookies);
  }

  /**
   * Get next cookie in rotation for an owner
   * @param owner Owner ID
   * @returns Next cookie in rotation or null if none available
   */
  getNextCookie(owner: string): CookieInfo | null {
    const cookies = this.ownerCookies.get(owner);
    if (!cookies || cookies.length === 0) return null;

    const currentIndex = this.currentIndexes.get(owner) || 0;
    const cookie = cookies[currentIndex];

    // Move to next cookie for next call
    this.currentIndexes.set(owner, (currentIndex + 1) % cookies.length);

    return cookie;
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
      if (currentIndex >= filteredCookies.length) {
        this.currentIndexes.set(owner, 0);
      }

      // Clear from cache
      this.validCookieCache.delete(owner);

      return true;
    }

    return false;
  }

  /**
   * Test if a cookie is valid
   * @param cookie Cookie string to test
   * @returns True if the cookie is valid
   */
  private async testCookie(cookie: string): Promise<boolean> {
    try {
      const currentUser = await noblox.setCookie(cookie);
      return !!currentUser;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get a valid cookie for a specific owner with caching
   * @param lobbyOwnerId Owner ID
   * @returns Valid cookie information or null if none available
   */
  async getValidCookie(lobbyOwnerId: string): Promise<CookieInfo | null> {
    // Check cache first
    const cached = this.validCookieCache.get(lobbyOwnerId);
    if (cached) {
      return cached;
    }

    try {
      // Get all cookies from database
      const cookies = await this.getDb().getBotCookies(lobbyOwnerId);
      const validCookies: CookieInfo[] = [];

      // Test each cookie and find valid ones
      for (const cookie of cookies) {
        const isValid = await this.testCookie(cookie.cookie);
        if (isValid) {
          validCookies.push(cookie);
        }
      }

      if (validCookies.length > 0) {
        // Add valid cookies to rotation
        this.addCookies(lobbyOwnerId, validCookies);
        
        // Cache the first valid cookie
        const firstValid = validCookies[0];
        this.validCookieCache.set(lobbyOwnerId, firstValid);
        
        return firstValid;
      }

      console.error(`No valid cookies found for ${lobbyOwnerId}`);
      await this.notificationService.sendErrorNotification(
        'Cookie validation',
        `No valid cookies found for bot ${lobbyOwnerId}`
      );
      
      return null;
    } catch (error) {
      console.error(`Error getting valid cookie for ${lobbyOwnerId}:`, error);
      return null;
    }
  }

  /**
   * Execute operation with cookie retry logic
   * @param botId Bot ID to get cookies for
   * @param operation Function that performs the operation with a cookie
   * @param maxAttempts Maximum number of different cookies to try
   * @returns Result of the operation or null if all attempts failed
   */
  async executeWithCookieRetry<T>(
    botId: string,
    operation: (cookie: CookieInfo) => Promise<T>,
    maxAttempts = SOCIALS_CONFIG.retry.maxAttempts
  ): Promise<T | null> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const cookie = await this.getValidCookie(botId);
      if (!cookie) return null;

      try {
        return await operation(cookie);
      } catch (error) {
        // Remove failed cookie and try next one
        this.removeCookie(botId, cookie.id);
        
        if (attempt === maxAttempts - 1) {
          console.error(`Operation failed after ${maxAttempts} cookie attempts for bot ${botId}`);
          return null;
        }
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

  /**
   * Get cache statistics
   * @returns Cache statistics
   */
  getCacheStats() {
    return {
      validCookieCache: this.validCookieCache.getStats(),
      ownersWithCookies: this.ownerCookies.size,
      totalCookiesInRotation: Array.from(this.ownerCookies.values()).reduce(
        (total, cookies) => total + cookies.length,
        0
      ),
    };
  }
}
