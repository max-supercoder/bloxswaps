import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { sendDiscordNotification } from "../../../../common/utils/discord-notification";
import type { TradeIdTimeoutMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class TradeIdTimeoutHandler extends BaseEventHandler<TradeIdTimeoutMessage> {
  readonly eventName = "trade_id_timeout";

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: TradeIdTimeoutMessage): Promise<void> {
    const { botId, tradeNonce } = message;

    const botState = this.ctx.gameSessionManager.getBotState(botId);
    if (botState?.currentTrade?.tradeNonce !== tradeNonce) {
      this.log("info", "Trade ID timeout for already-resolved trade, ignoring", { botId, tradeNonce });
      return;
    }

    this.log("error", "Bot timed out waiting for botTradeId", { botId, tradeNonce });

    sendDiscordNotification(
      `**Trade ID Timeout**\n` +
        `- **Bot ID:** ${botId}\n` +
        `- **Trade Nonce:** ${tradeNonce}\n` +
        `Bot never received a matching botTradeId via bot_state_update. Trade may be stuck.`,
      TRADE_INTEGRITY_WEBHOOK,
    );
  }
}
