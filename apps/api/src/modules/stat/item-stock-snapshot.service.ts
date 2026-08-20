import type { ItemDetails, Prisma } from "@bloxswaps/database";
import {
  type ItemFullQuantity,
  ItemQuantityService,
  PrismaService,
  RedisService,
} from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ItemService } from "../item/item.service";
import {
  ITEM_STOCK_LAST_STATE_KEY,
  ITEM_STOCK_RECORDER_LOCK_KEY,
  ITEM_STOCK_RECORDER_LOCK_TTL_MS,
} from "./stat.constants";

@Injectable()
export class ItemStockSnapshotService {
  private readonly logger = new Logger(ItemStockSnapshotService.name);
  private isRecording = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly itemService: ItemService,
    private readonly itemQuantityService: ItemQuantityService,
  ) {}

  /**
   * Record every item whose stock state changed since the last recorded row.
   *
   * Polls rather than subscribing to `item:quantity` on purpose: a bot going offline is a
   * `bots:live` TTL expiry, which fires no event at all, and that is exactly the sell-side
   * stockout most worth capturing.
   */
  @Cron(CronExpression.EVERY_5_SECONDS)
  async recordChangedStock() {
    if (this.isRecording) return; // Previous tick still running in this process
    this.isRecording = true;
    const startedAt = Date.now();
    try {
      if (!(await this.acquireTickLock())) return; // Another instance owns this tick

      const items = await this.itemService.getCachedItemDetails();
      if (!items.length) return;

      const fullQuantities =
        await this.itemQuantityService.getFullQuantities(items);
      const lastState = await this.redis
        .getClient()
        .hGetAll(ITEM_STOCK_LAST_STATE_KEY);

      const changes = items.flatMap((item) => {
        const quantities = fullQuantities[item.id];
        const price = item.prices[0];
        if (!quantities || !price) return [];

        const state = this.packState(quantities, item.stockLimit);
        if (lastState[item.id] === state) return [];

        return {
          state,
          row: {
            itemDetailsId: item.id,
            priceId: price.id,
            appAvailableQuantity: quantities.appAvailableQuantity,
            userAvailableQuantity: quantities.userAvailableQuantity,
            stockLimit: item.stockLimit,
            inventoryQuantity: quantities.inventoryQuantity,
            inventoryQuantityOnline: quantities.inventoryQuantityOnline,
            inProgressAppQuantity: quantities.inProgressAppQuantity,
            inProgressUserQuantity: quantities.inProgressUserQuantity,
          } satisfies Prisma.ItemStockSnapshotCreateManyInput,
        };
      });

      if (!changes.length) return;

      // Persist before advancing the baseline: a failure between the two replays this tick's rows
      // next time (a harmless duplicate), whereas the reverse would drop the change forever.
      await this.prisma.itemStockSnapshot.createMany({
        data: changes.map(({ row }) => row),
      });
      await this.redis
        .getClient()
        .hSet(
          ITEM_STOCK_LAST_STATE_KEY,
          Object.fromEntries(
            changes.map(({ row, state }) => [row.itemDetailsId, state]),
          ),
        );

      this.logger.log(
        `Recorded ${changes.length} item stock changes in ${Date.now() - startedAt}ms`,
      );
    } catch (error) {
      this.logger.error("Failed to record item stock snapshots", error);
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed > ITEM_STOCK_RECORDER_LOCK_TTL_MS / 2) {
        this.logger.warn(
          `Stock recorder took ${elapsed}ms, nearing ${ITEM_STOCK_RECORDER_LOCK_TTL_MS}ms lock TTL`,
        );
      }
      this.isRecording = false;
    }
  }

  /**
   * The cron fires on every API instance, so take a short self-expiring lock to keep exactly one
   * of them recording. Never released explicitly — releasing a lock that already expired mid-run
   * would hand a second instance a lock this one still believes it holds.
   */
  private async acquireTickLock() {
    const acquired = await this.redis
      .getClient()
      .set(ITEM_STOCK_RECORDER_LOCK_KEY, "1", {
        NX: true,
        PX: ITEM_STOCK_RECORDER_LOCK_TTL_MS,
      });
    return acquired === "OK";
  }

  /**
   * Compact comparison key. Deliberately excludes priceId — a price move is not a stock change,
   * and price history is already exact in the price table.
   */
  private packState(
    quantities: ItemFullQuantity,
    stockLimit: ItemDetails["stockLimit"],
  ) {
    return [
      quantities.appAvailableQuantity,
      quantities.userAvailableQuantity,
      stockLimit,
      quantities.inventoryQuantity,
      quantities.inventoryQuantityOnline,
      quantities.inProgressAppQuantity,
      quantities.inProgressUserQuantity,
    ].join("|");
  }
}
