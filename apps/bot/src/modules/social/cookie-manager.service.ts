import type { Bot, BotCookie } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  classifyRobloxFailure,
  RobloxApiError,
  RobloxClient,
} from "@bloxswaps/roblox";
import { Injectable } from "@nestjs/common";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { SOCIALS_CONFIG } from "./constants/social.constants";
import { CacheInstance } from "./social-cache.service";
import { SocialNotificationService } from "./social-notification.service";
import type { CookieInfo } from "./types/social.types";

// What /v1/users/authenticated proved about a cookie. "inconclusive" is deliberately distinct from
// "alive": a 429 there says nothing, and treating it as alive would strand a dead cookie in rotation.
type CookieVerdict = "alive" | "refused" | "inconclusive";

// Retired by value, not id — an edit in the ops console keeps the row id but earns a fresh try
@Injectable()
export class CookieManagerService {
  private readonly retired = new Map<Bot["id"], Set<BotCookie["cookie"]>>();
  private readonly validCookieCache = new CacheInstance<CookieInfo>(
    SOCIALS_CONFIG.cache.validCookies,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SocialNotificationService,
    private readonly roblox: RobloxClient,
  ) {}

  /** Roblox refused this identity — take it out of rotation and pick a different one next time. */
  retireCookie(
    botId: Bot["id"],
    cookie: BotCookie["cookie"],
    reason: string,
  ): void {
    const refused = this.retired.get(botId) ?? new Set<BotCookie["cookie"]>();
    if (refused.has(cookie)) return;

    refused.add(cookie);
    this.retired.set(botId, refused);
    this.validCookieCache.delete(botId);
    // A refused cookie needs a human to paste a new one, so it pages rather than rotating quietly
    void this.alertRetired(botId, reason);
  }

  // Names the bot, because the operator replacing the cookie in botops searches by name, not id
  private async alertRetired(botId: Bot["id"], reason: string): Promise<void> {
    const [bot, cookies] = await Promise.all([
      this.prisma.bot
        .findUnique({ where: { id: botId }, select: { name: true } })
        .catch(() => null),
      this.prisma.botCookie
        .findMany({ where: { botId }, select: { cookie: true } })
        .catch(() => []),
    ]);

    // Counted against the cookies that exist now: `retired` is keyed by value and keeps entries for
    // cookies an operator has since replaced, so its own size can exceed the real total.
    const refused = this.retired.get(botId);
    const out = cookies.filter((entry) => refused?.has(entry.cookie)).length;

    await this.notifications
      .sendAlertNotification(
        `**${bot?.name ?? botId}** — Roblox refused a cookie (${out}/${cookies.length} out of rotation).\n` +
          `**Refused with:** ${reason}, confirmed against /v1/users/authenticated\n` +
          (cookies.length > 0 && out >= cookies.length
            ? `**This bot is now OFFLINE for blocking, friending and VIP servers.** Replace the cookie in botops.`
            : `Replace it in botops.`),
        VIP_SERVER_WEBHOOK,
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

  // Throws once the attempts are spent, carrying the last failure rather than hiding it behind null
  async executeWithCookieRetry<T>(
    botId: Bot["id"],
    operation: (cookie: CookieInfo) => Promise<T>,
    maxAttempts = SOCIALS_CONFIG.retry.maxAttempts,
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const cookie = await this.getValidCookie(botId);

      try {
        return await operation(cookie);
      } catch (error) {
        lastError = error;
        if (classifyRobloxFailure(error) !== "rejected") continue;

        const verdict = await this.probeCookie(cookie);
        // Alive means the endpoint refused the ACTION, not the identity — another attempt would only
        // ask Roblox to repeat a decision it has already made.
        if (verdict === "alive") break;
        // Inconclusive proves nothing either way, so keep the cookie and let the next attempt run.
        if (verdict === "inconclusive") continue;

        this.retireCookie(
          botId,
          cookie.cookie,
          error instanceof RobloxApiError ? `HTTP ${error.status}` : "refused",
        );
      }
    }

    throw lastError ?? new Error(`No cookie attempt ran for bot ${botId}`);
  }

  /**
   * The friend endpoints answer 401/403 for their own rules as readily as Roblox does for a dead
   * cookie, so the failing call can never decide this alone. Ask the one endpoint with no business
   * rule to fail. A 429 or a socket error there is "inconclusive", never "alive" — collapsing those
   * into alive is what would leave a genuinely dead cookie in rotation.
   */
  private async probeCookie(cookie: CookieInfo): Promise<CookieVerdict> {
    try {
      await this.roblox.getAuthenticatedUser(cookie.cookie);
      return "alive";
    } catch (error) {
      return classifyRobloxFailure(error) === "rejected"
        ? "refused"
        : "inconclusive";
    }
  }

  /** Forget what this bot's cookies are, including which were refused. */
  clearCache(botId: Bot["id"]): void {
    this.validCookieCache.delete(botId);
    this.retired.delete(botId);
  }
}
