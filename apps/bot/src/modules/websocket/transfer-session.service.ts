import type { Bot, BotTransfer } from "@bloxswaps/database";
import { BotTradeStatus, TradeCancelReason } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import type { TransferSession } from "../handover/handover-registry.service";
import { HandoverRegistryService } from "../handover/handover-registry.service";
import { GameSessionManagerService } from "./game-session-manager.service";
import type { TradeItem } from "./schemas";
import { getInventoryKey } from "./utils/inventory-verification";

/**
 * The in-game half of a handover: everything the two bots' clients report about one BotTransfer.
 *
 * A transfer deliberately never occupies BotState.currentTrade — that field is a BotTrade id, and
 * every completion, cancellation and timeout path reads it as one. The registry is the transfer's
 * state, and the trade handlers consult it before they touch currentTrade.
 */
@Injectable()
export class TransferSessionService {
  private readonly logger = new Logger(TransferSessionService.name);

  constructor(
    private readonly registry: HandoverRegistryService,
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly prisma: PrismaService,
  ) {}

  // The window is open. The outgoing bot puts the batch on the board; the incoming bot offers
  // nothing. handleTradeStart clears the lua's leg ids, so both sides get theirs re-sent here.
  async started(session: TransferSession, botId: Bot["id"]): Promise<void> {
    this.logger.log(
      `Transfer ${session.transferId} window opened on bot ${botId}`,
    );
    await this.gameSessionManager.sendStateUpdate(botId, {
      currentTransferId: session.transferId,
    });

    if (botId !== session.fromBotId || session.itemsAdded) return;

    session.itemsAdded = true;
    await this.gameSessionManager.addItemsToTrade(botId, session.items);
  }

  /**
   * OfferItem is a fire-and-forget RemoteEvent, so add_items_to_trade's "itemsAdded" counts fires,
   * not accepted offers. The board as the Roblox server reports it back is the only proof the batch
   * is really on it — so the accept is triggered from here, never from the add's response.
   */
  async updated(
    transferId: BotTransfer["id"],
    botId: Bot["id"],
    ownOffer: TradeItem[],
  ): Promise<void> {
    const session = this.requireSession(transferId, botId, "trade_updated");
    if (!session) return;
    if (botId !== session.fromBotId) return;
    if (session.acceptedBots.has(botId)) return;
    if (!this.offersMatch(ownOffer, session.items)) return;

    session.acceptedBots.add(botId);
    this.logger.log(
      `Transfer ${transferId} batch is on the board, accepting from ${botId}`,
    );
    await this.gameSessionManager.acceptTrade(botId);
  }

  async acceptRequested(
    transferId: BotTransfer["id"],
    botId: Bot["id"],
    tradeItems: { userItems: TradeItem[]; botItems: TradeItem[] },
  ): Promise<void> {
    const session = this.requireSession(
      transferId,
      botId,
      "trade_accept_requested",
    );
    if (!session) return;
    if (session.acceptedBots.has(botId)) return;

    const isOutgoing = botId === session.fromBotId;
    const expectedOwn = isOutgoing ? session.items : [];
    const expectedCounterparty = isOutgoing ? [] : session.items;

    if (
      !this.offersMatch(tradeItems.botItems, expectedOwn) ||
      !this.offersMatch(tradeItems.userItems, expectedCounterparty)
    ) {
      this.logger.warn(
        `Transfer ${transferId} board does not match the batch on bot ${botId}, declining`,
      );
      await this.abort(session, TradeCancelReason.BOT_ITEMS_MISMATCHED);
      return;
    }

    session.acceptedBots.add(botId);
    await this.gameSessionManager.acceptTrade(botId);
  }

  // Both bots report the same completion, so the write is guarded on IN_PROGRESS and the waiter
  // ignores the second resolve. Each side deletes its own journal entry — they are separate files.
  async completed(
    transferId: BotTransfer["id"],
    botId: Bot["id"],
  ): Promise<void> {
    const session = this.requireSession(transferId, botId, "trade_completed");
    if (!session) return;

    await this.prisma.botTransfer.updateMany({
      where: { id: transferId, status: BotTradeStatus.IN_PROGRESS },
      data: { status: BotTradeStatus.COMPLETED, completedAt: new Date() },
    });
    session.settled.resolve(BotTradeStatus.COMPLETED);

    await this.gameSessionManager.deleteSettlementJournal(botId, {
      kind: "transfer",
      transferId,
    });
  }

  async cancelled(
    transferId: BotTransfer["id"],
    botId: Bot["id"],
  ): Promise<void> {
    const session = this.requireSession(transferId, botId, "trade_cancelled");
    if (!session) return;

    await this.settleCancelled(transferId, TradeCancelReason.DECLINED_IN_GAME);
    session.settled.resolve(BotTradeStatus.CANCELLED);
  }

  // Close the in-game window on both sides and record why. Used by the mismatch guard above and by
  // the handover runtime when a transfer runs out of time.
  async abort(
    session: TransferSession,
    cancelReason: TradeCancelReason,
  ): Promise<void> {
    await this.settleCancelled(session.transferId, cancelReason);
    session.settled.resolve(BotTradeStatus.CANCELLED);

    await Promise.all(
      [session.fromBotId, session.toBotId].map((botId) =>
        this.gameSessionManager
          .cancelTrade(botId)
          .catch((error: unknown) =>
            this.logger.warn(
              `Failed to close the transfer window on bot ${botId}: ${error instanceof Error ? error.message : String(error)}`,
            ),
          ),
      ),
    );
  }

  private async settleCancelled(
    transferId: BotTransfer["id"],
    cancelReason: TradeCancelReason,
  ): Promise<void> {
    await this.prisma.botTransfer.updateMany({
      where: { id: transferId, status: BotTradeStatus.IN_PROGRESS },
      data: {
        status: BotTradeStatus.CANCELLED,
        cancelReason,
        completedAt: new Date(),
      },
    });
  }

  // A transfer event for a session the runtime already closed is a late frame, not a failure.
  private requireSession(
    transferId: BotTransfer["id"],
    botId: Bot["id"],
    event: string,
  ): TransferSession | undefined {
    const session = this.registry.get(transferId);
    if (!session)
      this.logger.warn(
        `Ignoring ${event} for closed transfer ${transferId} from bot ${botId}`,
      );
    return session;
  }

  private offersMatch(offer: TradeItem[], expected: TradeItem[]): boolean {
    const counts = new Map<string, number>();
    for (const item of expected) {
      const key = getInventoryKey(item.name, item.category);
      counts.set(key, (counts.get(key) ?? 0) + item.quantity);
    }
    for (const item of offer) {
      const key = getInventoryKey(item.name, item.category);
      const remaining = (counts.get(key) ?? 0) - item.quantity;
      if (remaining === 0) counts.delete(key);
      else counts.set(key, remaining);
    }
    return counts.size === 0;
  }
}
