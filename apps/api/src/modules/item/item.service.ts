import { DataCache } from "@api/src/common/utils/data-cache";
import { ItemDetails } from "@bloxswaps/database";
import { ItemQuantityService, PubSubService } from "@bloxswaps/nest";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Subject } from "rxjs";
import { PrismaService } from "../prisma/prisma.service";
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
    private readonly itemQuantityService: ItemQuantityService,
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
    const items = await this.itemDetailsCache.get();
    return this.itemQuantityService.getQuantities(items);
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
