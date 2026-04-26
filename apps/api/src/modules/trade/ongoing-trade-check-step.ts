import { TradeStatus } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException } from "@nestjs/common";
import { subMilliseconds } from "date-fns";
import { TRADE_VALIDITY_TIMEOUT_MS } from "./trade.constants";
import { TradeStepContext } from "./trade.types";
import { TradeStep } from "./trade-step";

export class OngoingTradeCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  async execute(
    input: CreateTradeRequestDto,
    { prisma, session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    //  Get any in-progress trades that aren't waiting to be cleaned up
    const trade = await prisma.trade.findFirst({
      where: {
        userId: session.user.id,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
    });

    if (trade)
      throw new BadRequestException(
        "There is already a trade in progress. Cancel it to create a new trade",
      );

    return input;
  }
}
