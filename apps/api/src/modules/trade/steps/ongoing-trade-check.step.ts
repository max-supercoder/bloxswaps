import { TradeStatus, User } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { subMilliseconds } from "date-fns";
import { PrismaService } from "../../prisma/prisma.service";
import { TRADE_VALIDITY_TIMEOUT_MS } from "../trade.constants";
import { TradeStep } from "../trade.step";
import { TradeStepContext } from "../trade.types";

@Injectable()
export class OngoingTradeCheckStep extends TradeStep<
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
    if (await this.hasOngoingTrade(session.user.id))
      throw new BadRequestException(
        "There is already a trade in progress. Cancel it to create a new trade",
      );

    return input;
  }

  /**
   * Checks whether a user has an ongoing trade
   */
  private async hasOngoingTrade(userId: User["id"]) {
    //  Get any in-progress trades that aren't waiting to be cleaned up
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
    });

    return !!trade;
  }
}
