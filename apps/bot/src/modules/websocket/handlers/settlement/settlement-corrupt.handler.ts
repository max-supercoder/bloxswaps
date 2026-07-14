import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import type { SettlementCorruptMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class SettlementCorruptHandler extends BaseEventHandler<SettlementCorruptMessage> {
  readonly eventName = "settlement_corrupt";

  // The bot re-reports the same unreadable file on every sweep — page a human once per process.
  private readonly alerted = new Set<string>();

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: SettlementCorruptMessage): Promise<void> {
    const key = `${message.botId}:${message.file}`;
    if (this.alerted.has(key)) return;
    this.alerted.add(key);

    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**CRITICAL: Corrupt Settlement Journal File**`,
        `- **Bot ID:** ${message.botId}`,
        `- **Bot Trade ID:** ${message.botTradeId ?? "unknown"}`,
        `- **File:** ${message.file}`,
        `- **Reason:** ${message.reason}`,
        `- **Action:** The file may witness an irreversible item move. Journal file KEPT — pull it off the emulator and reconcile by hand.`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }
}
