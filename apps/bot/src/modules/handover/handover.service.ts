import { setTimeout as delay } from "node:timers/promises";
import type { Bot, BotHandover, ItemDetails } from "@bloxswaps/database";
import {
  BotCycleState,
  BotTradeStatus,
  HandoverOutcome,
  TradeCancelReason,
} from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import type { z } from "zod";
import {
  HANDOVER_DRAIN_POLL_MS,
  HANDOVER_DRAIN_TIMEOUT_MS,
  HANDOVER_LOBBY_JOIN_TIMEOUT_MS,
  HANDOVER_LOBBY_POLL_MS,
  TRANSFER_ITEM_TYPES_PER_TRADE,
  UNTRADEABLE_ITEM_NAMES,
} from "../../constants/handover.constants";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import type { ItemsMapSchema } from "../../schemas";
import { BotService } from "../bot/bot.service";
import { InventoryService } from "../inventory/inventory.service";
import { NotificationService } from "../notification/notification.service";
import { GameSessionManagerService } from "../websocket/game-session-manager.service";
import type { TradeItem } from "../websocket/schemas";
import { TransferSessionService } from "../websocket/transfer-session.service";
import { HandoverRegistryService } from "./handover-registry.service";

type InventorySnapshot = z.infer<typeof ItemsMapSchema>;

// One batch of the outgoing bot's stock: the ItemDetails rows the transfer is recorded against and
// the in-game names the lua offers them by.
interface TransferBatch {
  rows: Array<{ itemDetailsId: ItemDetails["id"]; quantity: number }>;
  items: TradeItem[];
}

/**
 * Shift changeover: the outgoing bot stops taking new work, finishes what it holds, and hands its
 * whole inventory to the incoming bot over ordinary in-game MM2 trades.
 */
@Injectable()
export class HandoverService implements OnModuleInit {
  private readonly logger = new Logger(HandoverService.name);
  private readonly running = new Set<Bot["id"]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly botService: BotService,
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly transferSession: TransferSessionService,
    private readonly registry: HandoverRegistryService,
    private readonly inventoryService: InventoryService,
    private readonly notificationService: NotificationService,
  ) {}

  // A run only exists in this process, so a restart strands every PENDING row. Close them honestly
  // rather than leaving a later reconciler waiting on a handover that will never progress. Cycle
  // states are left as they are: the outgoing bot may hold half its stock, and guessing which half
  // is worse than an operator reading the alert.
  async onModuleInit(): Promise<void> {
    const stranded = await this.prisma.botHandover.updateManyAndReturn({
      where: { outcome: HandoverOutcome.PENDING },
      data: {
        outcome: HandoverOutcome.FAILED,
        completedAt: new Date(),
        failureDetail: "Bot service restarted mid-handover",
      },
      select: { id: true, fromBotId: true, toBotId: true },
    });
    if (stranded.length === 0) return;

    await this.notificationService.sendDiscordNotification(
      [
        `**Handovers stranded by a restart** — ${stranded.length} marked FAILED`,
        ...stranded.map(
          (row) =>
            `- Handover ${row.id}: ${row.fromBotId} → ${row.toBotId}. Both bots keep their cycle state; check what each one holds before putting either back on shift.`,
        ),
      ].join("\n"),
      VIP_SERVER_WEBHOOK,
    );
  }

  /**
   * Validate the pair, open the BotHandover row, and run the changeover in the background. The row
   * id comes back immediately so the caller has something to follow — the run itself takes minutes.
   */
  async begin(
    fromBotId: Bot["id"],
    toBotId: Bot["id"],
  ): Promise<BotHandover["id"]> {
    if (fromBotId === toBotId)
      throw new Error("A bot cannot hand over to itself");
    if (this.running.has(fromBotId) || this.running.has(toBotId))
      throw new Error(`Bot ${fromBotId} or ${toBotId} is already handing over`);
    // Reserve before the first await: the guard above and the add must be atomic, or two calls that
    // arrive together both pass the check while the other is still awaiting requireConnectedBot.
    this.running.add(fromBotId).add(toBotId);

    try {
      const [fromBot, toBot] = await Promise.all([
        this.requireConnectedBot(fromBotId),
        this.requireConnectedBot(toBotId),
      ]);
      if (!toBot.linkCode)
        throw new Error(
          `Incoming bot ${toBot.name} has no link code to hand over into`,
        );

      const handover = await this.prisma.botHandover.create({
        data: { fromBotId, toBotId, itemsExpected: 0 },
      });
      this.run(handover, fromBot, toBot)
        .catch((error: unknown) =>
          this.logger.error(
            `Handover ${handover.id} could not be closed out: ${error instanceof Error ? error.message : String(error)}`,
          ),
        )
        .finally(() => {
          this.running.delete(fromBotId);
          this.running.delete(toBotId);
        });
      return handover.id;
    } catch (error) {
      // run() never started, so it will never release the reservation — do it here.
      this.running.delete(fromBotId);
      this.running.delete(toBotId);
      throw error;
    }
  }

  private async run(
    handover: BotHandover,
    fromBot: Bot,
    toBot: Bot,
  ): Promise<void> {
    let toInventoryBefore: InventorySnapshot | null = null;
    let itemsExpected: BotHandover["itemsExpected"] = 0;
    let failureDetail: BotHandover["failureDetail"] = null;

    try {
      await this.setCycleState(fromBot.id, BotCycleState.DRAINING);
      await this.setCycleState(toBot.id, BotCycleState.WARMING);

      await this.waitForDrain([fromBot.id, toBot.id]);

      const [fromInventory, toBefore] = await Promise.all([
        this.readInventory(fromBot),
        this.readInventory(toBot),
      ]);
      toInventoryBefore = toBefore;

      // Written before the first transfer, so a run that dies midway reads as a shortfall on a
      // real row rather than as a handover nobody can tell was even attempted.
      const batches = this.planTransfers(
        fromBot,
        fromInventory,
        await this.resolveItemDetails(fromInventory),
      );
      itemsExpected = batches.reduce(
        (total, batch) =>
          total + batch.rows.reduce((sum, row) => sum + row.quantity, 0),
        0,
      );
      await this.prisma.botHandover.update({
        where: { id: handover.id },
        data: { itemsExpected },
      });

      await this.setCycleState(fromBot.id, BotCycleState.HANDING_OVER);
      await this.moveToLobby(fromBot, toBot);

      for (const [index, batch] of batches.entries())
        await this.runTransfer(handover.id, fromBot, toBot, index + 1, batch);
    } catch (error) {
      failureDetail = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Handover ${handover.id} (${fromBot.name} → ${toBot.name}) failed: ${failureDetail}`,
      );
    }

    await this.finish(
      handover.id,
      fromBot,
      toBot,
      itemsExpected,
      toInventoryBefore,
      failureDetail,
    );
  }

  /**
   * Everything that must happen whether the run succeeded or died halfway.
   *
   * The resync is the highest-severity step here. A bot's inventory lives only in redis, is seeded
   * once on websocket connect and is otherwise maintained by per-trade deltas that touch a single
   * bot — nothing resyncs on a timer. Skip it and the incoming bot reads zero available for its
   * whole shift while physically holding the stock, and the outgoing bot's stale snapshot keeps
   * counting toward stockLimit, so within a day several accounts claim the same stock and real
   * deposits start being refused. Both failures are silent.
   */
  private async finish(
    handoverId: BotHandover["id"],
    fromBot: Bot,
    toBot: Bot,
    itemsExpected: BotHandover["itemsExpected"],
    toInventoryBefore: InventorySnapshot | null,
    failureDetail: BotHandover["failureDetail"],
  ): Promise<void> {
    this.botService.clearLobbyOverride(fromBot.id);
    // A run that got all the way through is winding down; one that did not stays HANDING_OVER,
    // because it is not true that its inventory moved.
    if (failureDetail === null)
      await this.setCycleState(fromBot.id, BotCycleState.RETIRING);

    const [fromResync, toResync] = await Promise.all([
      this.resyncInventory(fromBot),
      this.resyncInventory(toBot),
    ]);

    // itemsMoved is the incoming bot's real inventory growth, never the lua's report: OfferItem is
    // fire-and-forget, so add_items_to_trade counts fires and its failure count is always zero.
    const itemsMoved =
      toInventoryBefore && toResync
        ? Math.max(
            0,
            this.totalQuantity(toResync) -
              this.totalQuantity(toInventoryBefore),
          )
        : 0;
    const unmeasured =
      toInventoryBefore && toResync
        ? null
        : "Could not read the incoming bot's inventory, so itemsMoved is not measured";
    const resyncFailure =
      fromResync && toResync
        ? null
        : "Inventory resync failed — redis may disagree with what these bots hold";

    const details = [failureDetail, unmeasured, resyncFailure].filter(
      (detail) => detail !== null,
    );
    if (itemsMoved < itemsExpected)
      details.push(`Moved ${itemsMoved} of ${itemsExpected} items`);
    const outcome =
      details.length === 0 ? HandoverOutcome.COMPLETED : HandoverOutcome.FAILED;

    await this.prisma.botHandover.update({
      where: { id: handoverId },
      data: {
        outcome,
        itemsMoved,
        completedAt: new Date(),
        failureDetail: details.join("; ") || null,
      },
    });

    if (outcome === HandoverOutcome.COMPLETED) {
      await this.setCycleState(fromBot.id, BotCycleState.IDLE);
      await this.setCycleState(toBot.id, BotCycleState.ACTIVE);
      // Its link code override is gone, so the reconnect loop takes it home from here.
      this.botService
        .restartBot(fromBot.id)
        .catch((error: unknown) =>
          this.logger.warn(
            `Failed to send ${fromBot.name} back to its own lobby: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
    } else {
      const states = await this.prisma.bot.findMany({
        where: { id: { in: [fromBot.id, toBot.id] } },
        select: { name: true, cycleState: true },
      });
      await this.notificationService.sendDiscordNotification(
        [
          `**Handover FAILED** — ${fromBot.name} → ${toBot.name} (handover ${handoverId})`,
          `- **Items expected:** ${itemsExpected}`,
          `- **Items moved:** ${itemsMoved}`,
          `- **Detail:** ${details.join("; ")}`,
          `- **Cycle states:** ${states.map((bot) => `${bot.name} ${bot.cycleState}`).join(", ")}`,
          `- Check what each bot is holding, then move its cycle state back by hand.`,
        ].join("\n"),
        VIP_SERVER_WEBHOOK,
      );
    }
  }

  private async runTransfer(
    handoverId: BotHandover["id"],
    fromBot: Bot,
    toBot: Bot,
    executionOrder: number,
    batch: TransferBatch,
  ): Promise<void> {
    const transfer = await this.prisma.botTransfer.create({
      data: {
        handoverId,
        executionOrder,
        items: { create: batch.rows },
      },
    });
    const session = this.registry.open({
      transferId: transfer.id,
      handoverId,
      fromBotId: fromBot.id,
      toBotId: toBot.id,
      items: batch.items,
    });

    try {
      await Promise.all([
        this.gameSessionManager.sendStateUpdate(fromBot.id, {
          currentTransferId: transfer.id,
        }),
        this.gameSessionManager.sendStateUpdate(toBot.id, {
          currentTransferId: transfer.id,
        }),
      ]);
      await this.gameSessionManager.sendTradeRequest(fromBot.id, toBot.name);

      const status = await session.settled.getPromise().catch(async (error) => {
        await this.transferSession.abort(
          session,
          TradeCancelReason.BOT_TIMEOUT,
        );
        throw error;
      });
      if (status !== BotTradeStatus.COMPLETED)
        throw new Error(`Transfer ${transfer.id} ended ${status}`);
    } finally {
      this.registry.close(transfer.id);
      await Promise.all([
        this.gameSessionManager.sendStateUpdate(fromBot.id, {
          currentTransferId: null,
        }),
        this.gameSessionManager.sendStateUpdate(toBot.id, {
          currentTransferId: null,
        }),
      ]);
    }
  }

  // Postgres stays the source of truth for item ids, exactly as syncBotInventory treats it.
  private async resolveItemDetails(
    inventory: InventorySnapshot,
  ): Promise<Map<string, ItemDetails["id"]>> {
    if (inventory.length === 0) return new Map();

    const rows = await this.prisma.itemDetails.findMany({
      where: {
        OR: inventory.map(({ inGameName, type }) => ({ inGameName, type })),
      },
      select: { id: true, inGameName: true, type: true },
    });
    return new Map(
      rows.map((row) => [`${row.inGameName}:${row.type}`, row.id]),
    );
  }

  // MM2 fits four distinct item types per side, and quantity per slot is unbounded because items
  // stack — so the batch count is ceil(distinct types / 4), not a function of how many items there
  // are. Stacks with no ItemDetails row cannot be recorded against a transfer and are left behind.
  private planTransfers(
    fromBot: Bot,
    inventory: InventorySnapshot,
    itemDetailsIds: Map<string, ItemDetails["id"]>,
  ): TransferBatch[] {
    const batches: TransferBatch[] = [];
    const unknown: string[] = [];

    for (const stack of inventory) {
      if (stack.quantity <= 0) continue;
      // The default gun and knife are in every inventory and cannot be traded — offering one declines
      // the whole in-game trade, so never plan a transfer for them.
      if (UNTRADEABLE_ITEM_NAMES.has(stack.inGameName)) continue;

      const itemDetailsId = itemDetailsIds.get(
        `${stack.inGameName}:${stack.type}`,
      );
      if (!itemDetailsId) {
        unknown.push(`${stack.inGameName} [${stack.type}] x${stack.quantity}`);
        continue;
      }

      const last = batches.at(-1);
      const batch =
        last && last.rows.length < TRANSFER_ITEM_TYPES_PER_TRADE
          ? last
          : { rows: [], items: [] };
      if (batch !== last) batches.push(batch);

      batch.rows.push({ itemDetailsId, quantity: stack.quantity });
      batch.items.push({
        name: stack.inGameName,
        quantity: stack.quantity,
        category: stack.type,
      });
    }

    if (unknown.length > 0)
      this.logger.warn(
        `Leaving ${unknown.length} unrecognised stack(s) with ${fromBot.name}: ${unknown.join(", ")}`,
      );

    return batches;
  }

  /**
   * launchRoblox force-stops the app, so the outgoing bot's socket drops and the reconnect loop
   * relaunches it — into Bot.linkCode, i.e. straight back to its own lobby, abandoning the
   * handover. The override makes every relaunch path (crash recovery, watchdog, forced restart)
   * target the incoming bot's lobby instead, so the reconnect loop keeps its job and stops fighting
   * this one. finish() clears it, and the bot goes home on its next relaunch.
   */
  private async moveToLobby(fromBot: Bot, toBot: Bot): Promise<void> {
    const linkCode = toBot.linkCode;
    if (!linkCode)
      throw new Error(
        `Incoming bot ${toBot.name} has no link code to hand over into`,
      );

    await this.botService.moveToLobby(fromBot.id, linkCode);

    const deadline = Date.now() + HANDOVER_LOBBY_JOIN_TIMEOUT_MS;
    for (;;) {
      const lobby = await this.gameSessionManager
        .getAllLobbyPlayers(fromBot.id)
        .catch(() => []);
      if (lobby.some((player) => player.userId.toString() === toBot.id)) return;
      if (Date.now() >= deadline)
        throw new Error(
          `${fromBot.name} did not reach ${toBot.name}'s lobby within ${HANDOVER_LOBBY_JOIN_TIMEOUT_MS}ms`,
        );
      await delay(HANDOVER_LOBBY_POLL_MS);
    }
  }

  private async waitForDrain(botIds: Bot["id"][]): Promise<void> {
    const deadline = Date.now() + HANDOVER_DRAIN_TIMEOUT_MS;
    for (;;) {
      const remaining = await this.prisma.botTrade.count({
        where: { botId: { in: botIds }, status: BotTradeStatus.IN_PROGRESS },
      });
      if (remaining === 0) return;
      if (Date.now() >= deadline)
        throw new Error(
          `${remaining} bot trade(s) still in progress after ${HANDOVER_DRAIN_TIMEOUT_MS}ms`,
        );
      await delay(HANDOVER_DRAIN_POLL_MS);
    }
  }

  private async setCycleState(
    botId: Bot["id"],
    cycleState: Bot["cycleState"],
  ): Promise<void> {
    await this.prisma.bot.update({
      where: { id: botId },
      data: { cycleState },
    });
    // bots:live is what allocate_trade.lua gates on, and it is only refreshed every check tick —
    // push it now so the bot stops being allocated trades the moment it leaves rotation.
    this.botService.syncRedisLiveSet();
  }

  private async readInventory(bot: Bot): Promise<InventorySnapshot> {
    const response = await this.gameSessionManager.getUserInventory(
      bot.id,
      bot.name,
    );
    if (!response.success || !response.data?.items)
      throw new Error(
        `Failed to read ${bot.name}'s inventory: ${response.error ?? "no items in response"}`,
      );
    return response.data.items;
  }

  // Returns the snapshot it pushed, or null when the read or the push failed — the caller records
  // that in failureDetail rather than reporting a handover that quietly left redis wrong.
  private async resyncInventory(bot: Bot): Promise<InventorySnapshot | null> {
    try {
      const items = await this.readInventory(bot);
      await this.inventoryService.syncBotInventory({
        id: bot.id,
        name: bot.name,
        items,
        game: "MM2",
      });
      return items;
    } catch (error) {
      this.logger.error(
        `Failed to resync ${bot.name}'s inventory after the handover: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private totalQuantity(inventory: InventorySnapshot): number {
    return inventory.reduce((total, stack) => total + stack.quantity, 0);
  }

  private async requireConnectedBot(botId: Bot["id"]): Promise<Bot> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    if (!this.gameSessionManager.getBotState(botId)?.isConnected)
      throw new Error(`Bot ${bot.name} is not connected`);

    const pending = await this.prisma.botHandover.count({
      where: {
        outcome: HandoverOutcome.PENDING,
        OR: [{ fromBotId: botId }, { toBotId: botId }],
      },
    });
    if (pending > 0)
      throw new Error(`Bot ${bot.name} already has a pending handover`);

    return bot;
  }
}
