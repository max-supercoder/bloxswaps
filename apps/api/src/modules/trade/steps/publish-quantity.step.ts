import { ItemQuantityService, TradeUtilsService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { TradeStep } from "../trade.step";
import { CreatedTrade, PersistTradeInput } from "../trade.types";

@Injectable()
export class PublishQuantityStep extends TradeStep<
  PersistTradeInput & { trade: CreatedTrade },
  CreatedTrade
> {
  constructor(
    private readonly itemQuantityService: ItemQuantityService,
    private readonly tradeUtils: TradeUtilsService,
  ) {
    super();
  }

  async execute(
    input: PersistTradeInput & { trade: CreatedTrade },
  ): Promise<CreatedTrade> {
    await this.itemQuantityService.publishQuantities(
      this.tradeUtils.getTradeItemDetails(input.trade),
    );
    return input.trade;
  }
}
