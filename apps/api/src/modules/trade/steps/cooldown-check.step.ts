import { Role } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { TradeStep } from "../trade.step";
import { TradeStepContext } from "../trade.types";
import { TradeCooldownService } from "../trade-cooldown.service";

@Injectable()
export class CooldownCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  constructor(private readonly cooldownService: TradeCooldownService) {
    super();
  }

  async execute(
    input: CreateTradeRequestDto,
    { session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    if (session.user.roles.includes(Role.ADMIN)) return input;

    const remainingSeconds =
      await this.cooldownService.getCooldownRemainingSeconds(session.user.id);

    if (remainingSeconds > 0)
      throw new BadRequestException(
        `You must wait ${remainingSeconds} seconds before creating a new trade`,
      );

    return input;
  }
}
