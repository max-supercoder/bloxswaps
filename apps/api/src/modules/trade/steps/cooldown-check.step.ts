import {
  Role,
  TradeCancelReason,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { differenceInSeconds, subSeconds } from "date-fns";
import { PrismaService } from "../../prisma/prisma.service";
import {
  TRADE_CANCELLATION_EXTRA_SECONDS_PER_CANCELLATION,
  TRADE_CANCELLATION_LOOKBACK_SECONDS,
  TRADE_CANCELLATION_MAX_COOLDOWN_SECONDS,
  TRADE_CANCELLATION_MIN_COOLDOWN_SECONDS,
} from "../trade.constants";
import { TradeStep } from "../trade.step";
import { TradeStepContext } from "../trade.types";

@Injectable()
export class CooldownCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async execute(
    input: CreateTradeRequestDto,
    { session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    // No cooldown if the user is an ADMIN
    if (session.user.roles.includes(Role.ADMIN)) return input;

    const remainingSeconds = await this.getCooldownRemainingSeconds(
      session.user.id,
    );

    if (remainingSeconds > 0)
      throw new BadRequestException(
        `You must wait ${remainingSeconds} seconds before creating a new trade`,
      );

    return input;
  }

  /**
   * Calculate how many seconds a user has to wait before their cooldown is over (if they have a current cooldown, otherwise 0)
   */
  private async getCooldownRemainingSeconds(
    userId: User["id"],
  ): Promise<number> {
    const now = new Date();

    const cancellationsInLookback = await this.getCancellationsInLookback(
      userId,
      now,
    );

    const mostRecentCancelledAt = cancellationsInLookback[0]?.updatedAt;
    if (!mostRecentCancelledAt) return 0;

    const cooldownSeconds = this.getCooldownSeconds(
      cancellationsInLookback.length,
    );
    const elapsedSinceLastCancel = differenceInSeconds(
      now,
      mostRecentCancelledAt,
    );

    // Calculate how long the user has to wait if they are still in their cooldown window, otherwise if they are past their cooldown window they no longer have to wait
    return Math.max(0, cooldownSeconds - elapsedSinceLastCancel);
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
   * Calculate the value of how long this person is required to wait based on how many trades they've cancelled or partially completed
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
