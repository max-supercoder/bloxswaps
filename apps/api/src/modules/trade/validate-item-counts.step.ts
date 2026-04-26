import { TradeRole } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException } from "@nestjs/common";
import { TradeStepContext } from "./trade.types";
import { TradeStep } from "./trade-step";

export class ValidateItemCountsStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  execute(
    input: CreateTradeRequestDto,
    _: TradeStepContext,
  ): CreateTradeRequestDto | Promise<CreateTradeRequestDto> {
    // Can't have any duplicate items
    const itemDetailsIds = new Set(
      input.items.map((item) => item.itemDetailsId),
    );

    if (itemDetailsIds.size !== input.items.length)
      throw new BadRequestException("Trade cannot contain duplicate items");

    // Must specify the right numbers of each type of item
    const roleCounts = { [TradeRole.APP]: 0, [TradeRole.USER]: 0 };

    input.items.forEach((item) => {
      roleCounts[item.tradeRole] += 1;
    });

    if (roleCounts[TradeRole.USER] < 1)
      throw new BadRequestException(
        "You must give at least 1 item in your trade",
      );
    if (roleCounts[TradeRole.USER] > 4)
      throw new BadRequestException(
        "You can only give a maximum of 4 distinct items in your trade",
      );
    if (roleCounts[TradeRole.APP] > 4)
      throw new BadRequestException(
        "You can only receive a maximum of 4 distinct items in your trade",
      );

    return input;
  }
}
