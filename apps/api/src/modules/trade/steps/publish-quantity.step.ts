import { Injectable } from "@nestjs/common";
import { ItemService } from "../../item/item.service";
import { TradeStep } from "../trade.step";
import { CreatedTrade, PersistTradeInput } from "../trade.types";
import { TradeUtilsService } from "../trade-utils.service";

@Injectable()
export class PublishQuantityStep extends TradeStep<
  PersistTradeInput & { trade: CreatedTrade },
  CreatedTrade
> {
  constructor(
    private readonly itemService: ItemService,
    private readonly tradeUtils: TradeUtilsService,
  ) {
    super();
  }

  async execute(
    input: PersistTradeInput & { trade: CreatedTrade },
  ): Promise<CreatedTrade> {
    await this.itemService.publishItemQuantities(
      this.tradeUtils.getTradeItemDetailsIds(input.trade),
    );
    return input.trade;
  }
}
