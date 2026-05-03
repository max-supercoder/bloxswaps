import { DataCache } from "@api/src/common/utils/data-cache";
import { ItemDetails } from "@bloxswaps/database";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Subject } from "rxjs";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { RedisService } from "../redis/redis.service";
import { ITEM_DETAILS_CACHE_TTL, QUANTITIES_CACHE_TTL } from "./item.constants";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";

@Injectable()
export class ItemService implements OnModuleInit, OnModuleDestroy {
  private readonly itemQuantityUpdates =
    new Subject<ItemQuantityMessageEvent>();
  private unsubscribe?: () => Promise<void>;

  private itemDetailsCache = new DataCache(
    () => this.fetchItemsWithPrices(),
    ITEM_DETAILS_CACHE_TTL,
  );
  private quantitiesCache = new DataCache(
    () => this.fetchQuantities(),
    QUANTITIES_CACHE_TTL,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubSub: PubSubService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit() {
    this.unsubscribe = await this.pubSub.subscribe("item:quantity", (message) =>
      this.itemQuantityUpdates.next({ data: message }),
    );
  }

  async onModuleDestroy() {
    await this.unsubscribe?.();
    this.itemQuantityUpdates.complete();
  }

  /**
   * Refresh the quantities cache and broadcast updated availability for the given items.
   * Uses forceRefresh so the read is guaranteed to start after the caller's Redis mutations
   * landed — a deduped refresh could ride a concurrent fetch and miss the caller's changes.
   */
  async publishItemQuantities(itemDetailsIds: string[]) {
    if (itemDetailsIds.length === 0) return;

    const updatedQuantities = await this.quantitiesCache.forceRefresh();

    await Promise.all(
      itemDetailsIds.map((itemDetailsId) =>
        this.pubSub.publish("item:quantity", {
          itemDetailsId,
          ...(updatedQuantities[itemDetailsId] ?? {
            appAvailableQuantity: 0,
            userAvailableQuantity: 0,
          }),
        }),
      ),
    );
  }

  async getItemsWithPrices() {
    // Get cached itemDetails and quantities
    const items = await this.itemDetailsCache.get();
    const quantitiesMap = await this.quantitiesCache.get();
    // Inject quantities into the item details
    return items.map((item) => {
      const quantities = quantitiesMap[item.id] ?? {
        appAvailableQuantity: 0,
        userAvailableQuantity: 0,
      };

      return {
        ...item,
        ...quantities,
      };
    });
  }

  private async fetchItemsWithPrices() {
    return await this.prisma.itemDetails.findMany({
      where: {
        prices: {
          some: {},
        },
      },
      include: {
        prices: {
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
      },
    });
  }

  async fetchQuantities() {
    const [registeredBotsArray, liveBotsArray] = await Promise.all([
      this.redis.client.sMembers("bots:registered"),
      this.redis.client.sMembers("bots:live"),
    ]);

    const liveBotsSet = new Set(liveBotsArray);

    // Fire the 60-Command Redis Pipeline
    const promises: Promise<Record<string, string>>[] = [];
    for (const botId of registeredBotsArray) {
      promises.push(this.redis.client.hGetAll(`bot:${botId}:inventory`));
      promises.push(this.redis.client.hGetAll(`bot:${botId}:in_progress_app`));
      promises.push(this.redis.client.hGetAll(`bot:${botId}:in_progress_user`));
    }

    const results = await Promise.all(promises);

    // Structure the Redis data by Bot ID in memory
    const botData: Record<
      string,
      {
        inventory: Record<string, string>;
        inProgressApp: Record<string, string>;
        inProgressUser: Record<string, string>;
      }
    > = {};

    let resultIndex = 0;
    for (const botId of registeredBotsArray) {
      botData[botId] = {
        inventory: results[resultIndex++],
        inProgressApp: results[resultIndex++],
        inProgressUser: results[resultIndex++],
      };
    }

    // Get the base items so we know what to calculate
    const items = await this.itemDetailsCache.get();

    // Calculate the final quantities map
    const quantitiesMap: Record<
      string,
      { appAvailableQuantity: number; userAvailableQuantity: number }
    > = {};

    for (const item of items) {
      // The total quantity of this item available to users from live bots (not promised in in-progress trades)
      let appAvailableQuantity = 0;
      // The total quantity of this item that is held as inventory in all (live and non-live bots)
      // and is promised to the app in in-progress trades
      let totalInventoryAndInProgressUser = 0;

      for (const botId of registeredBotsArray) {
        const inventory = parseInt(
          botData[botId].inventory[item.id] || "0",
          10,
        );
        const inProgressApp = parseInt(
          botData[botId].inProgressApp[item.id] || "0",
          10,
        );
        const inProgressUser = parseInt(
          botData[botId].inProgressUser[item.id] || "0",
          10,
        );

        // Items are only available to the user if they are in a live bot's inventory
        // If they are available, add them to the total available of this item
        if (liveBotsSet.has(botId)) {
          const available = inventory - inProgressApp;
          if (available > 0) appAvailableQuantity += available;
        }
        // We don't need a bot to be live for the items to count in our inventory
        totalInventoryAndInProgressUser += inventory + inProgressUser;
      }

      quantitiesMap[item.id] = {
        appAvailableQuantity,
        userAvailableQuantity: Math.max(
          0,
          item.stockLimit - totalInventoryAndInProgressUser,
        ),
      };
    }

    return quantitiesMap;
  }

  async getItemsWithPricesByIds(itemIds: ItemDetails["id"][]) {
    return await this.prisma.itemDetails.findMany({
      where: {
        id: {
          in: itemIds,
        },
      },
      include: {
        prices: {
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
      },
    });
  }

  getItemQuantityUpdates() {
    return this.itemQuantityUpdates.asObservable();
  }

  async updateItemManualPrice(
    itemDetailsId: ItemDetails["id"],
    manualPrice: boolean,
  ) {
    return await this.prisma.itemDetails.update({
      where: { id: itemDetailsId },
      data: { manualPrice },
    });
  }
}
