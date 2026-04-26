import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { ForbiddenException } from "@nestjs/common";
import { TradeStepContext } from "./trade.types";
import { TradeStep } from "./trade-step";

export class BanCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  async execute(
    input: CreateTradeRequestDto,
    { userService, session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    if (await userService.userIsBanned(session.user.id))
      throw new ForbiddenException(
        "You are banned from trading for misconduct",
      );

    return input;
  }
}
