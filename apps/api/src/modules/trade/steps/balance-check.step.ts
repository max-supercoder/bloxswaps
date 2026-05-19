import { BadRequestException, Injectable } from "@nestjs/common";
import { UserService } from "../../user/user.service";
import { TradeStep } from "../trade.step";
import { EnrichedTradeInput, TradeStepContext } from "../trade.types";

@Injectable()
export class BalanceCheckStep extends TradeStep<
  EnrichedTradeInput,
  EnrichedTradeInput
> {
  constructor(private readonly userService: UserService) {
    super();
  }

  async execute(
    input: EnrichedTradeInput,
    { session }: TradeStepContext,
  ): Promise<EnrichedTradeInput> {
    const {
      values: { netValue },
    } = input;
    const siteBalance = await this.userService.getUserSiteBalance(
      session.user.id,
    );
    const balanceAfter = siteBalance.plus(netValue);

    if (balanceAfter.lessThan(0))
      throw new BadRequestException(
        `Insufficient site balance to complete trade. You need ${balanceAfter.absoluteValue()} more balance`,
      );

    return input;
  }
}
