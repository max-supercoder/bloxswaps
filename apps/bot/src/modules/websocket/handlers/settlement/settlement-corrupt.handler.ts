import { Injectable } from "@nestjs/common";
import { SETTLEMENT_REVIEW_WEBHOOK } from "../../../../constants/webhook.constants";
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

    // The file name carries the leg id, so the row it belongs to is one lookup away — without it a
    // human has no way to tell which move the torn file witnesses. Pull the raw bytes off the
    // device too: an alert nobody can read is an alert nobody can act on.
    // Neither leg may reject: the dedupe key above is already burned, so a failure here would lose
    // the only human-facing witness of a possibly irreversible item move for the process lifetime.
    const [subject, content] = await Promise.all([
      this.describeSubject(message),
      this.ctx.botService
        .readSettlementJournalFile(message.botId, message.file)
        .catch((error: unknown) => {
          this.log("warn", "Failed to pull corrupt journal file over ADB", {
            botId: message.botId,
            file: message.file,
            error: error instanceof Error ? error.message : String(error),
          });
          return null;
        }),
    ]);

    const lines = [
      `**Settlement Review: Corrupt Journal File**`,
      `- **Bot ID:** ${message.botId}`,
      ...subject,
      `- **File:** ${message.file}`,
      `- **Reason:** ${message.reason}`,
      `- **Action:** The file may witness an irreversible item move. Journal file KEPT — reconcile by hand.`,
    ];
    // "" is not a failed pull — cat exits 0 on a zero-byte file, and that emptiness IS the diagnostic.
    if (content === null)
      lines.push(`- **Note:** Could not pull the file over ADB.`);
    else if (content === "")
      lines.push(
        `- **Note:** File is EMPTY on device — the write was truncated before any bytes landed.`,
      );

    await this.ctx.notificationService.sendDiscordNotification(
      lines.join("\n"),
      SETTLEMENT_REVIEW_WEBHOOK,
      content ? { filename: message.file, content } : undefined,
    );
  }

  // A torn file names either a user trade leg or an inter-bot transfer. A lookup failure degrades
  // to "unknown" rather than throwing — the alert is the point, not the enrichment.
  private async describeSubject(
    message: SettlementCorruptMessage,
  ): Promise<string[]> {
    if (message.kind === "transfer") {
      const transfer = message.transferId
        ? await this.ctx.prisma.botTransfer
            .findUnique({
              where: { id: message.transferId },
              include: { handover: true },
            })
            .catch(() => null)
        : null;
      return [
        `- **Transfer ID:** ${message.transferId ?? "unknown"}`,
        `- **Handover:** ${transfer ? `${transfer.handover.id} (${transfer.handover.fromBotId} to ${transfer.handover.toBotId})` : "unknown"}`,
        `- **Transfer Status:** ${transfer?.status ?? "transfer not found"}`,
      ];
    }

    const botTrade = message.botTradeId
      ? await this.ctx.tradeService
          .getBotTradeById(message.botTradeId)
          .catch(() => null)
      : null;
    return [
      `- **Bot Trade ID:** ${message.botTradeId ?? "unknown"}`,
      `- **Parent Trade ID:** ${botTrade?.trade.id ?? "unknown"}`,
      `- **Bot Trade Status:** ${botTrade?.status ?? "leg not found"}`,
      `- **User:** ${botTrade ? `${botTrade.trade.user.robloxUsername} (${botTrade.trade.user.robloxUserId})` : "unknown"}`,
    ];
  }
}
