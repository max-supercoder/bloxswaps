import { Injectable } from "@nestjs/common";
import { sendDiscordNotification } from "../../../../common/utils/discord-notification";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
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
    const { botId } = message;

    const botState = this.ctx.gameSessionManager.getBotState(botId);
    if (!botState?.currentTrade) {
      this.log(
        "info",
        "Trade ID timeout for already-resolved trade, ignoring",
        { botId },
      );
      return;
    }

    this.log("error", "Bot timed out waiting for botTradeId", { botId });

    const tradeState = botState.currentTrade;
    const history = this.ctx.gameSessionManager.formatTradeHistory(botId);

    sendDiscordNotification(
      `**Trade ID Timeout**\n` +
        `- **Bot ID:** ${botId}\n` +
        (tradeState
          ? `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})\n- **Bot Trade ID:** ${tradeState.tradeId}\n`
          : "") +
        `Bot never received a matching botTradeId via bot_state_update. Trade may be stuck.\n\`\`\`\n${history}\n\`\`\``,
      TRADE_INTEGRITY_WEBHOOK,
    );
  }
}
