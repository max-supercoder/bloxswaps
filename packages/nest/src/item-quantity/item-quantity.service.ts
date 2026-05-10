import { Injectable } from "@nestjs/common";
import { PubSubService } from "../pubsub/pubsub.service";
import { RedisService } from "../redis/redis.service";
import type { ItemQuantities, ItemQuantitySource } from "./item-quantity.types";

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
    const snapshot = await this.redis.fetchBotInventories();
    const result: ItemQuantities = {};

    for (const item of items) {
      let appAvailableQuantity = 0;
      let totalInventoryAndInProgressUser = 0;

      for (const bot of Object.values(snapshot)) {
        const inventory = bot.inventory[item.id] ?? 0;
        const inProgressApp = bot.inProgressApp[item.id] ?? 0;
        const inProgressUser = bot.inProgressUser[item.id] ?? 0;

        if (bot.isLive) {
          const available = inventory - inProgressApp;
          if (available > 0) appAvailableQuantity += available;
        }
        totalInventoryAndInProgressUser += inventory + inProgressUser;
      }

      result[item.id] = {
        appAvailableQuantity,
        userAvailableQuantity: Math.max(
          0,
          item.stockLimit - totalInventoryAndInProgressUser,
        ),
      };
    }

    return result;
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
