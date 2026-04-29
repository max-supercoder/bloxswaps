import { TradeRole } from "@bloxswaps/database";
import { BadRequestException, Injectable } from "@nestjs/common";
import { RedisService } from "../../redis/redis.service";
import { TradeStep } from "../trade.step";
import {
  EnrichedTradeInput,
  SuccessfulRedisAllocationResult,
  TradeStepContext,
} from "../trade.types";

@Injectable()
export class AllocateBotsStep extends TradeStep<
  EnrichedTradeInput,
  EnrichedTradeInput & { allocation: SuccessfulRedisAllocationResult }
> {
  constructor(private readonly redis: RedisService) {
    super();
  }

  async execute(
    input: EnrichedTradeInput,
    _: TradeStepContext,
  ): Promise<
    EnrichedTradeInput & { allocation: SuccessfulRedisAllocationResult }
  > {
    const allocation = await this.redis.client.allocateTrade({
      userItems: input.items.filter((i) => i.tradeRole === TradeRole.USER),
      appItems: input.items.filter((i) => i.tradeRole === TradeRole.APP),
    });

    if (!allocation.success) throw new BadRequestException(allocation.error);

    return { ...input, allocation };
  }
}
