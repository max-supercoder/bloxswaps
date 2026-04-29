import { TradeRole } from "@bloxswaps/database";
import { BadRequestException, Injectable } from "@nestjs/common";
import { RedisService } from "../../redis/redis.service";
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
    _: TradeStepContext,
  ): Promise<PersistTradeInput> {
    const allocationResult = await this.redis.client.allocateTrade({
      userItems: input.items.filter((i) => i.tradeRole === TradeRole.USER),
      appItems: input.items.filter((i) => i.tradeRole === TradeRole.APP),
    });

    if (!allocationResult.success)
      throw new BadRequestException(allocationResult.error);

    return { ...input, allocation: allocationResult.allocation };
  }
}
