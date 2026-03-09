import { Injectable } from "@nestjs/common";
import type { TradeUpdatedMessage } from "../../schemas";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles trade update events when items are added/removed
 */
@Injectable()
export class TradeUpdatedHandler extends BaseEventHandler<TradeUpdatedMessage> {
  readonly eventName = "trade_updated";

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: TradeUpdatedMessage): Promise<void> {
    const { botId, userItems, botItems } = message;

    this.log("info", "Trade updated", {
      botId,
      userItemsCount: String(userItems?.length || 0),
      botItemsCount: String(botItems?.length || 0),
    });

    const botState = this.ctx.gameSessionManager.getBotState(botId);
    if (!botState?.currentTrade) {
      this.log(
        "info",
        "Trade update skipped — trade state not yet initialized",
        { botId },
      );
      return;
    }

    const updatedTradeState: TradeState = {
      ...botState.currentTrade,
      botItems: botItems || [],
      userItems: userItems || [],
    };

    this.ctx.gameSessionManager.setBotTrade(botId, updatedTradeState);
    this.log("info", "Trade state updated", {
      tradeId: String(updatedTradeState.tradeId),
      botId,
      expectedItems: updatedTradeState.expectedItems
        .map(
          (item) =>
            `${this.ctx.itemDetailsCache.getDisplayName(item.name)} (${item.name}) x ${item.quantity}`,
        )
        .join(", "),
      userItems: updatedTradeState.userItems
        .map(
          (item) =>
            `${this.ctx.itemDetailsCache.getDisplayName(item.name)} (${item.name}) x ${item.quantity}`,
        )
        .join(", "),
    });
  }

  async validate(message: TradeUpdatedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade update message");
      return false;
    }

    return true;
  }
}
