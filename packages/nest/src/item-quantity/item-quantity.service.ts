import type { BotInventoriesSnapshot } from "@bloxswaps/redis";
import { Injectable } from "@nestjs/common";
import { PubSubService } from "../pubsub/pubsub.service";
import { RedisService } from "../redis/redis.service";
import type {
  ItemFullQuantities,
  ItemFullQuantity,
  ItemQuantities,
  ItemQuantitySource,
} from "./item-quantity.types";

@Injectable()
export class ItemQuantityService {
  constructor(
    private readonly redis: RedisService,
    private readonly pubSub: PubSubService,
  ) {}

  /**
   * Compute available quantities for the given items from the current bot inventory state.
   *
   * `appAvailableQuantity` is summed across live bots only (in-progress-app subtracted).
   * `userAvailableQuantity` is the remaining headroom under the item's stockLimit, counting
   * inventory + in-progress-user across all registered bots (live or not).
   */
  async getQuantities(items: ItemQuantitySource[]): Promise<ItemQuantities> {
    const full = await this.getFullQuantities(items);

    return Object.fromEntries(
      Object.entries(full).map(
        ([itemDetailsId, { appAvailableQuantity, userAvailableQuantity }]) => [
          itemDetailsId,
          { appAvailableQuantity, userAvailableQuantity },
        ],
      ),
    );
  }

  /**
   * Same projection as `getQuantities`, but also returns the raw components each availability is
   * derived from. Availability alone is lossy — `userAvailableQuantity` clamps at 0 and
   * `appAvailableQuantity` filters to live bots — so recording stock state needs these.
   */
  async getFullQuantities(
    items: ItemQuantitySource[],
  ): Promise<ItemFullQuantities> {
    const snapshot = await this.redis.fetchBotInventories();

    return Object.fromEntries(
      items.map((item) => [
        item.id,
        this.getItemFullQuantitiesFromSnapshot(item, snapshot),
      ]),
    );
  }

  /**
   * Sum one item across every bot in a single inventory snapshot, so all five numbers describe
   * the same instant.
   */
  private getItemFullQuantitiesFromSnapshot(
    item: ItemQuantitySource,
    snapshot: BotInventoriesSnapshot,
  ): ItemFullQuantity {
    let appAvailableQuantity = 0;
    let inventoryQuantity = 0;
    let inventoryQuantityOnline = 0;
    let inProgressAppQuantity = 0;
    let inProgressUserQuantity = 0;

    for (const bot of Object.values(snapshot)) {
      const inventory = bot.inventory[item.id] ?? 0;
      const inProgressApp = bot.inProgressApp[item.id] ?? 0;
      const inProgressUser = bot.inProgressUser[item.id] ?? 0;

      if (bot.isLive) {
        const available = inventory - inProgressApp;
        if (available > 0) appAvailableQuantity += available;
        inventoryQuantityOnline += inventory;
      }
      // Not gated on isLive — an offline bot's stock still counts against stockLimit
      inventoryQuantity += inventory;
      inProgressAppQuantity += inProgressApp;
      inProgressUserQuantity += inProgressUser;
    }

    return {
      appAvailableQuantity,
      userAvailableQuantity: Math.max(
        0,
        item.stockLimit - (inventoryQuantity + inProgressUserQuantity),
      ),
      inventoryQuantity,
      inventoryQuantityOnline,
      inProgressAppQuantity,
      inProgressUserQuantity,
    };
  }

  /**
   * Publish current quantity events for the given items via pubsub.
   * No-ops on empty input.
   */
  async publishQuantities(items: ItemQuantitySource[]): Promise<void> {
    if (items.length === 0) return;
    const quantities = await this.getQuantities(items);
    await Promise.all(
      items.map((item) =>
        this.pubSub.publish("item:quantity", {
          itemDetailsId: item.id,
          ...(quantities[item.id] ?? {
            appAvailableQuantity: 0,
            userAvailableQuantity: 0,
          }),
        }),
      ),
    );
  }
}
