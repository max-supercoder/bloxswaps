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
    const { botId, botTradeId, transferId, userItems, botItems } = message;

    if (transferId != null) {
      await this.ctx.transferSession.updated(transferId, botId, botItems);
      return;
    }

    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;

    this.log(
      "info",
      "Trade updated",
      this.buildLogContext({
        message,
        tradeState: currentTradeState,
      }),
    );

    if (!currentTradeState) {
      this.log(
        "info",
        "Trade update skipped - trade state not yet initialized",
        this.buildLogContext({ message }),
      );
      return;
    }

    if (botTradeId == null || botTradeId !== currentTradeState.tradeId) {
      this.log(
        "warn",
        "Trade update skipped - botTradeId missing or mismatch",
        {
          botId,
          messageBotTradeId: botTradeId,
          currentBotTradeId: currentTradeState.tradeId,
        },
      );
      return;
    }

    const updatedTradeState: TradeState = {
      ...currentTradeState,
      botItems: botItems || [],
      userItems: userItems || [],
    };

    this.ctx.gameSessionManager.setBotTrade(botId, updatedTradeState);
    this.log(
      "info",
      "Trade state updated",
      this.buildLogContext({
        message,
        tradeState: updatedTradeState,
        extra: {
          botTradeId: updatedTradeState.tradeId,
        },
      }),
    );
  }

  async validate(message: TradeUpdatedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade update message");
      return false;
    }

    return true;
  }
}
