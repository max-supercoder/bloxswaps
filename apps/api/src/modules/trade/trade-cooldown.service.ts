import { TradeCancelReason, TradeStatus, User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { differenceInSeconds, subSeconds } from "date-fns";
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
   * How many seconds the user must wait right now before creating a new trade.
   */
  async getCooldownRemainingSeconds(userId: User["id"]): Promise<number> {
    const now = new Date();
    const cancellations = await this.getCancellationsInLookback(userId, now);

    const mostRecentCancelledAt = cancellations[0]?.updatedAt;
    if (!mostRecentCancelledAt) return 0;

    const cooldownSeconds = this.getCooldownSeconds(cancellations.length);
    const elapsedSinceLastCancel = differenceInSeconds(
      now,
      mostRecentCancelledAt,
    );

    return Math.max(0, cooldownSeconds - elapsedSinceLastCancel);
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
        cancelReason: {
          in: [
            TradeCancelReason.USER_CANCELLED,
            TradeCancelReason.DECLINED_IN_GAME,
          ],
        },
        status: {
          in: [TradeStatus.CANCELLED, TradeStatus.PARTIALLY_COMPLETED],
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
