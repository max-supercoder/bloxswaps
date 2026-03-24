import { ItemDetails } from "@bloxswaps/database";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Subject } from "rxjs";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";

@Injectable()
export class ItemService implements OnModuleInit, OnModuleDestroy {
  private readonly itemQuantityUpdates =
    new Subject<ItemQuantityMessageEvent>();
  private unsubscribe?: () => Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubSub: PubSubService,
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

  async getItemsWithPrices() {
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
