import type { BotHandover, BotTrade, BotTransfer } from "@bloxswaps/database";
import { BotTradeStatus } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import {
  SETTLEMENT_REVIEW_WEBHOOK,
  TRADE_INTEGRITY_WEBHOOK,
} from "../../../../constants/webhook.constants";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import type { SettlementReplayMessage, TradeItem } from "../../schemas";
import { getInventoryKey } from "../../utils/inventory-verification";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class SettlementReplayHandler extends BaseEventHandler<SettlementReplayMessage> {
  readonly eventName = "settlement_replay";

  // The bot replays every journal entry it still holds on a timer, so a reconciliation
  // already running for a leg must not be started a second time. Kept per kind: BotTrade and
  // BotTransfer ids are both autoincrement ints and would otherwise shadow each other.
  private readonly inFlight = new Set<BotTrade["id"]>();
  private readonly transfersInFlight = new Set<BotTransfer["id"]>();
  // An entry we can neither credit nor delete is replayed on every sweep — alert a human once
  // per leg per process instead of flooding the webhook every 60 seconds.
  private readonly alerted = new Set<BotTrade["id"]>();
  private readonly transfersAlerted = new Set<BotTransfer["id"]>();

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: SettlementReplayMessage): Promise<void> {
    if (message.kind === "transfer") {
      const { transferId } = message;
      if (transferId == null)
        throw new Error(
          `Transfer settlement replay from bot ${message.botId} carries no transferId`,
        );
      if (this.transfersInFlight.has(transferId)) return;

      this.transfersInFlight.add(transferId);
      try {
        await this.reconcileTransfer(transferId, message);
      } finally {
        this.transfersInFlight.delete(transferId);
      }
      return;
    }

    const { botTradeId } = message;
    if (botTradeId == null)
      throw new Error(
        `Trade settlement replay from bot ${message.botId} carries no botTradeId`,
      );
    if (this.inFlight.has(botTradeId)) return;

    this.inFlight.add(botTradeId);
    try {
      await this.reconcile(botTradeId, message);
    } finally {
      this.inFlight.delete(botTradeId);
    }
  }

  private async reconcile(
    botTradeId: BotTrade["id"],
    message: SettlementReplayMessage,
  ): Promise<void> {
    const { botId } = message;

    const botTrade = await this.ctx.tradeService.getBotTradeById(botTradeId);
    if (!botTrade) {
      await this.alert("CRITICAL: Settlement Replay Leg Not Found", message, [
        `- **Reason:** No bot trade row exists for this journal entry — items may have moved untracked. Journal file KEPT.`,
      ]);
      return;
    }
    if (botTrade.botId !== botId) {
      await this.alert("CRITICAL: Settlement Replay Bot Mismatch", message, [
        `- **Owning Bot ID:** ${botTrade.botId}`,
        `- **Reason:** The journal entry was replayed by a bot that does not own the leg. Journal file KEPT.`,
      ]);
      return;
    }
    // The status flip and the site-balance credit are one transaction, so COMPLETED means the
    // user was paid for this leg — the witness has done its job.
    if (botTrade.status === BotTradeStatus.COMPLETED) {
      await this.ctx.gameSessionManager.deleteSettlementJournal(botId, {
        kind: "trade",
        botTradeId: botTrade.id,
      });
      return;
    }
    if (message.state === "settled") {
      await this.reconcileSettled(botTrade, message);
      return;
    }

    await this.reconcilePending(botTrade, message);
  }

  /**
   * state == "settled": written only from AcceptTrade.OnClientEvent(complete) — a RemoteEvent only
   * the Roblox server can fire. It is trusted: no inventory read, no baseline, no re-verification
   * (an inventory diff replayed later would be against a decayed baseline and is meaningless).
   *
   * The one thing that IS re-checked is the entry's own record of what the Roblox server said the
   * bot received: it is the durable form of the anti-fraud control trade-completed applies live.
   */
  private async reconcileSettled(
    botTrade: BotTradeWithAllRelations,
    message: SettlementReplayMessage,
  ): Promise<void> {
    const { receivedItems, expectedUserItems } = message;

    if (receivedItems && !this.itemsCover(receivedItems, expectedUserItems)) {
      await this.alert(
        "CRITICAL: Settlement Replay Received Items Mismatch",
        message,
        [
          `- **Parent Trade ID:** ${botTrade.trade.id}`,
          `- **Bot Trade Status:** ${botTrade.status}`,
          `- **Received Items:** ${this.formatTradeItems(receivedItems)}`,
          `- **Reason:** The Roblox server reported items the bot never expected to receive, so the leg is not credited. Journal file KEPT.`,
        ],
      );
      return;
    }

    await this.completeFromJournal(botTrade, message);
  }

  /**
   * state == "pending": we were about to accept and do not know whether the items moved.
   *
   * It is never resolved here. The embedded baseline is only comparable in-window, and nothing the
   * backend can read after the fact proves the in-game trade window has closed — a "nothing moved"
   * read on an open window is a TOCTOU, and deleting the witness on it would destroy the only
   * record of an item move that lands a second later. The in-window resolution lives in
   * trade-cancelled (clean_cancel deletes the entry against a still-valid baseline); anything that
   * reaches this path gets a human, never a credit and never a delete.
   */
  private async reconcilePending(
    botTrade: BotTradeWithAllRelations,
    message: SettlementReplayMessage,
  ): Promise<void> {
    const { botId } = message;

    // The leg is live right now — its own pending entry is not stranded. The next sweep retries it.
    if (this.ctx.gameSessionManager.getBotState(botId)?.currentTrade) return;

    await this.alert(
      "Settlement Review: Stranded Pending Entry",
      message,
      [
        `- **Parent Trade ID:** ${botTrade.trade.id}`,
        `- **Bot Trade Status:** ${botTrade.status}`,
        // The pre-accept quantities are what the bot's inventory has to be compared against by hand.
        `- **Bot Quantities Before Accept:** ${message.botInventoryBaseline.map((item) => `${item.inGameName} [${item.type}] x${item.quantity}`).join(", ") || "none"}`,
        `- **Reason:** The bot fired AcceptTrade for this leg and nothing resolved the entry in-window, so it is unknown whether the items moved. Journal file KEPT — compare the bot's inventory to the quantities above and settle by hand.`,
      ],
      SETTLEMENT_REVIEW_WEBHOOK,
    );
  }

  // completeBotTrade un-cancels a CANCELLED leg and credits the user, and is idempotent. It
  // returns { success: true } for a duplicate no-op too, so the durable COMPLETED status — which
  // is written in the same transaction as the credit — is what gates the delete.
  private async completeFromJournal(
    botTrade: BotTradeWithAllRelations,
    message: SettlementReplayMessage,
  ): Promise<void> {
    const { botId } = message;

    try {
      await this.ctx.tradeService.completeBotTrade(botTrade.id, botId);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      await this.alert(
        "CRITICAL: Settlement Replay completeBotTrade Failed — Items Moved Without DB Settlement",
        message,
        [
          `- **Parent Trade ID:** ${botTrade.trade.id}`,
          `- **Bot Trade Status:** ${botTrade.status}`,
          `- **Error:** ${errorMessage}`,
        ],
      );
      throw error;
    }

    const settled = await this.ctx.tradeService.getBotTradeById(botTrade.id);
    if (settled?.status !== BotTradeStatus.COMPLETED)
      throw new Error(
        `Bot trade ${botTrade.id} is ${settled?.status ?? "missing"} after completeBotTrade — user not credited, journal kept`,
      );

    this.log("info", "Settlement replay credited user from journal", {
      botId,
      botTradeId: botTrade.id,
      previousStatus: botTrade.status,
      state: message.state,
      robloxUsername: botTrade.trade.user.robloxUsername,
      robloxUserId: botTrade.trade.user.robloxUserId,
    });

    await this.ctx.gameSessionManager.deleteSettlementJournal(botId, {
      kind: "trade",
      botTradeId: botTrade.id,
    });
  }

  // True when every received item is an expected item of at least that quantity.
  private itemsCover(received: TradeItem[], expected: TradeItem[]): boolean {
    const expectedMap = new Map<string, number>();
    for (const item of expected) {
      const key = getInventoryKey(item.name, item.category);
      expectedMap.set(key, (expectedMap.get(key) ?? 0) + item.quantity);
    }

    return received.every((item) => {
      const key = getInventoryKey(item.name, item.category);
      return item.quantity <= (expectedMap.get(key) ?? 0);
    });
  }

  /**
   * A transfer journal is the same witness for an inter-bot move: the items are already on the
   * other bot, so nothing here credits a user — it repairs the record and, crucially, resyncs both
   * bots' redis inventories, because a settled-but-unrecorded transfer is exactly the state where
   * redis and the game disagree with nothing else to correct it.
   *
   * Both participants hold their own file for the same transfer, so either of them may replay it.
   */
  private async reconcileTransfer(
    transferId: BotTransfer["id"],
    message: SettlementReplayMessage,
  ): Promise<void> {
    const { botId } = message;

    const transfer = await this.ctx.prisma.botTransfer.findUnique({
      where: { id: transferId },
      include: { handover: true },
    });
    if (!transfer) {
      await this.alertTransfer(
        "CRITICAL: Settlement Replay Transfer Not Found",
        transferId,
        message,
        [
          `- **Reason:** No bot transfer row exists for this journal entry — stock may have moved between bots untracked. Journal file KEPT.`,
        ],
      );
      return;
    }
    if (
      transfer.handover.fromBotId !== botId &&
      transfer.handover.toBotId !== botId
    ) {
      await this.alertTransfer(
        "CRITICAL: Settlement Replay Transfer Bot Mismatch",
        transferId,
        message,
        [
          `- **Handover:** ${transfer.handover.fromBotId} to ${transfer.handover.toBotId}`,
          `- **Reason:** The journal entry was replayed by a bot that is not part of this handover. Journal file KEPT.`,
        ],
      );
      return;
    }

    // Same rule as a pending trade entry: nothing readable after the fact proves the in-game window
    // closed, so a pending transfer is escalated to a human and never resolved here.
    if (message.state !== "settled") {
      if (this.ctx.handoverRegistry.get(transferId)) return;
      await this.alertTransfer(
        "Settlement Review: Stranded Pending Transfer Entry",
        transferId,
        message,
        [
          `- **Transfer Status:** ${transfer.status}`,
          `- **Reason:** The bot fired AcceptTrade for this transfer and nothing resolved the entry in-window. Journal file KEPT — compare both bots' inventories and settle by hand.`,
        ],
        SETTLEMENT_REVIEW_WEBHOOK,
      );
      return;
    }

    if (transfer.status !== BotTradeStatus.COMPLETED) {
      await this.ctx.prisma.botTransfer.update({
        where: { id: transferId },
        data: {
          status: BotTradeStatus.COMPLETED,
          cancelReason: null,
          completedAt: new Date(),
        },
      });
      await this.resyncHandoverBots(transfer.handover);
    }

    await this.ctx.gameSessionManager.deleteSettlementJournal(botId, {
      kind: "transfer",
      transferId,
    });
  }

  // The items provably moved, so whichever side the backend missed holds a stale redis snapshot.
  // Loud rather than fatal: on failure the journal file stays for the next sweep to retry.
  private async resyncHandoverBots(handover: BotHandover): Promise<void> {
    const bots = await this.ctx.prisma.bot.findMany({
      where: { id: { in: [handover.fromBotId, handover.toBotId] } },
    });

    await Promise.all(
      bots.map((bot) =>
        this.updateBotInventory(bot).catch((error: unknown) =>
          this.log(
            "error",
            "Failed to resync bot inventory from a transfer journal",
            {
              botId: bot.id,
              handoverId: handover.id,
              error: error instanceof Error ? error.message : String(error),
            },
          ),
        ),
      ),
    );
  }

  private async alert(
    title: string,
    message: SettlementReplayMessage,
    extraLines: string[],
    webhook: string = TRADE_INTEGRITY_WEBHOOK,
  ): Promise<void> {
    const botTradeId = message.botTradeId;
    if (botTradeId == null || this.alerted.has(botTradeId)) return;
    this.alerted.add(botTradeId);

    await this.sendAlert(
      title,
      message,
      [`- **Bot Trade ID:** ${botTradeId}`, ...extraLines],
      webhook,
    );
  }

  private async alertTransfer(
    title: string,
    transferId: BotTransfer["id"],
    message: SettlementReplayMessage,
    extraLines: string[],
    webhook: string = TRADE_INTEGRITY_WEBHOOK,
  ): Promise<void> {
    if (this.transfersAlerted.has(transferId)) return;
    this.transfersAlerted.add(transferId);

    await this.sendAlert(
      title,
      message,
      [`- **Transfer ID:** ${transferId}`, ...extraLines],
      webhook,
    );
  }

  private async sendAlert(
    title: string,
    message: SettlementReplayMessage,
    extraLines: string[],
    webhook: string,
  ): Promise<void> {
    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**${title}**`,
        `- **Bot ID:** ${message.botId}`,
        ...extraLines,
        `- **User:** ${message.username} (${message.userId})`,
        `- **Journal State:** ${message.state}`,
        `- **Journal Written:** ${message.ts ? new Date(message.ts * 1000).toISOString() : "unknown"}`,
        `- **Expected User Items:** ${this.formatTradeItems(message.expectedUserItems)}`,
        `- **Expected Bot Items:** ${this.formatTradeItems(message.expectedBotItems)}`,
      ].join("\n"),
      webhook,
    );
  }
}
