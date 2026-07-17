import { TradeCancelReason, TradeStatus, User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { addSeconds, differenceInSeconds, subSeconds } from "date-fns";
import {
  TRADE_CANCELLATION_EXTRA_SECONDS_PER_CANCELLATION,
  TRADE_CANCELLATION_LOOKBACK_SECONDS,
  TRADE_CANCELLATION_MAX_COOLDOWN_SECONDS,
  TRADE_CANCELLATION_MIN_COOLDOWN_SECONDS,
} from "./trade.constants";

@Injectable()
export class TradeCooldownService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The timestamp at which the user's current cooldown expires, or null if no active cooldown.
   */
  async getCooldownExpiresAt(userId: User["id"]): Promise<Date | null> {
    const now = new Date();
    const cancellations = await this.getCancellationsInLookback(userId, now);

    const mostRecentCancelledAt = cancellations[0]?.updatedAt;
    if (!mostRecentCancelledAt) return null;

    const expiresAt = addSeconds(
      mostRecentCancelledAt,
      this.getCooldownSeconds(cancellations.length),
    );

    return expiresAt > now ? expiresAt : null;
  }

  /**
   * How many seconds the user must wait right now before creating a new trade.
   */
  async getCooldownRemainingSeconds(userId: User["id"]): Promise<number> {
    const expiresAt = await this.getCooldownExpiresAt(userId);
    if (!expiresAt) return 0;
    return Math.max(0, differenceInSeconds(expiresAt, new Date()));
  }

  /**
   * The cooldown duration that would apply to the user's next cancellation.
   */
  async getNextCancellationCooldown(userId: User["id"]): Promise<number> {
    const cancellations = await this.getCancellationsInLookback(
      userId,
      new Date(),
    );
    return this.getCooldownSeconds(cancellations.length + 1);
  }

  /**
   * Get the trades that have been cancelled or partially completed in the lookback window for trade creation cooldowns
   */
  private async getCancellationsInLookback(userId: User["id"], now: Date) {
    return await this.prisma.trade.findMany({
      where: {
        userId,
        status: {
          in: [TradeStatus.CANCELLED, TradeStatus.PARTIALLY_COMPLETED],
        },
        // Count on the LEG reason, not the parent's: a per-leg cancel finalized by a
        // sibling completion leaves the parent PARTIALLY_COMPLETED with a null reason,
        // yet the cancelled leg still carries USER_CANCELLED — this must still count.
        botTrades: {
          some: {
            cancelReason: {
              in: [
                TradeCancelReason.USER_CANCELLED,
                TradeCancelReason.DECLINED_IN_GAME,
              ],
            },
          },
        },
        updatedAt: {
          gte: subSeconds(now, TRADE_CANCELLATION_LOOKBACK_SECONDS),
        },
      },
      orderBy: { updatedAt: "desc" },
      select: { updatedAt: true },
    });
  }

  /**
   * Calculate the cooldown duration based on the number of cancellations in the lookback window
   */
  private getCooldownSeconds(cancellationsCount: number) {
    return Math.min(
      TRADE_CANCELLATION_MAX_COOLDOWN_SECONDS,
      TRADE_CANCELLATION_MIN_COOLDOWN_SECONDS +
        (cancellationsCount - 1) *
          TRADE_CANCELLATION_EXTRA_SECONDS_PER_CANCELLATION,
    );
  }
}
