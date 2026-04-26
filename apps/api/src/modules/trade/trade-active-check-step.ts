import { Role } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { ServiceUnavailableException } from "@nestjs/common";
import { TradeStepContext } from "./trade.types";
import { TradeStep } from "./trade-step";

export class TradeActiveCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  async execute(
    input: CreateTradeRequestDto,
    { settingService, session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    if (
      !session.user.roles.includes(Role.ADMIN) &&
      !(await settingService.getSetting("trade.active"))
    )
      throw new ServiceUnavailableException(
        "Trading is currently unavailable. Please try again later.",
      );

    return input;
  }
}
