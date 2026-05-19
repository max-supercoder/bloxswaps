import { TradeRole } from "@bloxswaps/database";
import { RedisService } from "@bloxswaps/nest";
import { BadRequestException, Injectable } from "@nestjs/common";
import { TRADE_VALIDITY_TIMEOUT_MS } from "../trade.constants";
import { TradeStep } from "../trade.step";
import {
  EnrichedTradeInput,
  PersistTradeInput,
  TradeStepContext,
} from "../trade.types";

@Injectable()
export class AllocateBotsStep extends TradeStep<
  EnrichedTradeInput,
  PersistTradeInput
> {
  constructor(private readonly redis: RedisService) {
    super();
  }

  async execute(
    input: EnrichedTradeInput,
    { session }: TradeStepContext,
  ): Promise<PersistTradeInput> {
    const allocationResult = await this.redis.allocateTrade({
      userId: session.user.id,
      validityMs: TRADE_VALIDITY_TIMEOUT_MS,
      userItems: input.items.filter((i) => i.tradeRole === TradeRole.USER),
      appItems: input.items.filter((i) => i.tradeRole === TradeRole.APP),
    });

    if (!allocationResult.success)
      throw new BadRequestException(allocationResult.error);

    return { ...input, allocation: allocationResult.allocation };
  }
}
