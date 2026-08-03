import type { Bot, BotCookie } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { classifyRobloxFailure } from "@bloxswaps/roblox";
import { Injectable } from "@nestjs/common";
import { SOCIALS_CONFIG } from "./constants/social.constants";
import { CacheInstance } from "./social-cache.service";
import { SocialNotificationService } from "./social-notification.service";
import type { CookieInfo } from "./types/social.types";

/**
 * Hands out a bot's cookie and rotates off the ones Roblox refuses.
 *
 * Retired by VALUE, not id: pasting a fresh cookie over a refused row in the ops console keeps the
 * row's id, and retiring by id would leave the replacement unusable until this process restarted.
 */
@Injectable()
export class CookieManagerService {
  private readonly retired = new Map<Bot["id"], Set<BotCookie["cookie"]>>();
  private readonly validCookieCache = new CacheInstance<CookieInfo>(
    SOCIALS_CONFIG.cache.validCookies,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SocialNotificationService,
  ) {}

  /** Roblox refused this identity — take it out of rotation and pick a different one next time. */
  retireCookie(botId: Bot["id"], cookie: BotCookie["cookie"]): void {
    const refused = this.retired.get(botId) ?? new Set<BotCookie["cookie"]>();
    if (refused.has(cookie)) return;

    refused.add(cookie);
    this.retired.set(botId, refused);
    this.validCookieCache.delete(botId);
    // A refused cookie needs a human to paste a new one, so it pages rather than rotating quietly
    this.notifications
      .sendAlertNotification(
        `Roblox refused a cookie on bot ${botId} — ${refused.size} now out of rotation. Replace it in botops.`,
      )
      .catch(() => undefined);
  }

  /** The bot's first cookie Roblox has not refused. Throws once every one of them has been. */
  async getValidCookie(botId: Bot["id"]): Promise<CookieInfo> {
    const cached = this.validCookieCache.get(botId);
    if (cached) return cached;

    const cookies = await this.prisma.botCookie.findMany({
      where: { botId },
      select: { id: true, cookie: true, botId: true },
      orderBy: { id: "asc" },
    });
    if (cookies.length === 0) throw new Error(`No cookies found for ${botId}`);

    const refused = this.retired.get(botId);
    const next = refused
      ? cookies.find((entry) => !refused.has(entry.cookie))
      : cookies[0];
    if (!next) {
      throw new Error(`Roblox refused every cookie on file for bot ${botId}`);
    }

    this.validCookieCache.set(botId, next);
    return next;
  }

  /**
   * Run `operation` against the bot's cookies, rotating off each one Roblox refuses. Returns null
   * once the attempts are spent or every cookie has been refused — callers treat that as "no reading".
   */
  async executeWithCookieRetry<T>(
    botId: Bot["id"],
    operation: (cookie: CookieInfo) => Promise<T>,
    maxAttempts = SOCIALS_CONFIG.retry.maxAttempts,
  ): Promise<T | null> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let cookie: CookieInfo;
      try {
        cookie = await this.getValidCookie(botId);
      } catch {
        return null;
      }

      try {
        return await operation(cookie);
      } catch (error) {
        // Only a refused (or unclassified) identity retires a cookie — a 429, captcha, CSRF or 5xx
        // says nothing about it, and retiring on those burned a bot's whole rotation.
        const failure = classifyRobloxFailure(error);
        if (failure === "rejected" || failure === "unknown")
          this.retireCookie(botId, cookie.cookie);
      }
    }

    return null;
  }

  /** Forget what this bot's cookies are, including which were refused. */
  clearCache(botId: Bot["id"]): void {
    this.validCookieCache.delete(botId);
    this.retired.delete(botId);
  }
}
