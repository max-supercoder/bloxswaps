import { DataCache } from "@api/src/common/utils/data-cache";
import { ItemDetails, ItemGroupType } from "@bloxswaps/database";
import {
  CreateItemGroupRequestDto,
  UpdateItemGroupRequestDto,
} from "@bloxswaps/dto";
import {
  ItemQuantityService,
  PrismaService,
  PubSubService,
} from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Subject } from "rxjs";
import { ITEM_DETAILS_CACHE_TTL, QUANTITIES_CACHE_TTL } from "./item.constants";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";

export interface RelatedItemGroup {
  id: string;
  name: string;
  type: ItemGroupType;
  isPublic: boolean;
}

export interface RelatedItemEntry {
  id: string;
  displayName: string;
  inGameName: string;
  rarity: string;
  type: string;
  image: string;
  chroma: boolean;
  year: number | null;
  groupIds: string[];
}

export interface RelatedItemsResponse {
  groups: RelatedItemGroup[];
  items: RelatedItemEntry[];
}

@Injectable()
export class ItemService implements OnModuleInit, OnModuleDestroy {
  private RELATED_ITEMS_TTL_MS = 60 * 60 * 1000;
  private relatedItemsCaches = new Map<
    string,
    DataCache<RelatedItemsResponse>
  >();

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

  async getRelatedItems(itemDetailsId: string) {
    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });

    if (!item) throw new NotFoundException("Item not found");

    let cache = this.relatedItemsCaches.get(itemDetailsId);
    if (!cache) {
      cache = new DataCache(
        () => this.fetchRelatedItems(itemDetailsId),
        this.RELATED_ITEMS_TTL_MS,
        true,
      );
      this.relatedItemsCaches.set(itemDetailsId, cache);
    }

    return cache.get();
  }

  private async fetchRelatedItems(
    itemDetailsId: string,
  ): Promise<RelatedItemsResponse> {
    // 1. Get all groups this item belongs to
    const memberships = await this.prisma.itemGroupMembership.findMany({
      where: { itemDetailsId },
      include: {
        group: {
          select: { id: true, name: true, type: true, isPublic: true },
        },
      },
    });

    if (memberships.length === 0) return { groups: [], items: [] };

    const groupIds = memberships.map((m) => m.groupId);

    // 2. Batch-fetch all members of those groups (excluding the queried item)
    const allMemberships = await this.prisma.itemGroupMembership.findMany({
      where: {
        groupId: { in: groupIds },
        itemDetailsId: { not: itemDetailsId },
      },
      include: {
        itemDetails: {
          select: {
            id: true,
            inGameName: true,
            displayName: true,
            rarity: true,
            type: true,
            image: true,
            chroma: true,
            year: true,
          },
        },
      },
    });

    // 3. Deduplicate items, collecting all groups each one shares with the queried item
    const itemMap = new Map<
      string,
      {
        details: (typeof allMemberships)[number]["itemDetails"];
        groupIds: Set<string>;
      }
    >();

    for (const m of allMemberships) {
      const existing = itemMap.get(m.itemDetailsId);
      if (existing) {
        existing.groupIds.add(m.groupId);
      } else {
        itemMap.set(m.itemDetailsId, {
          details: m.itemDetails,
          groupIds: new Set([m.groupId]),
        });
      }
    }

    // 4. Sort: items sharing more groups with the queried item rank higher
    const items: RelatedItemEntry[] = [...itemMap.values()]
      .map(({ details, groupIds }) => ({
        ...details,
        groupIds: [...groupIds],
      }))
      .sort((a, b) => b.groupIds.length - a.groupIds.length);

    return {
      groups: memberships.map((m) => m.group),
      items,
    };
  }

  async getItemGroups() {
    return await this.prisma.itemGroup.findMany({
      include: {
        items: {
          include: {
            itemDetails: true,
          },
        },
      },
    });
  }

  async createItemGroup(dto: CreateItemGroupRequestDto) {
    return await this.prisma.itemGroup.create({
      data: {
        name: dto.name,
        type: dto.type,
        isPublic: dto.isPublic,
        items: {
          create: dto.itemIds.map((itemDetailsId) => ({ itemDetailsId })),
        },
      },
      include: {
        items: {
          include: { itemDetails: true },
        },
      },
    });
  }

  async updateItemGroup(groupId: string, dto: UpdateItemGroupRequestDto) {
    const group = await this.prisma.itemGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) throw new NotFoundException("Item group not found");
    if (group.type === ItemGroupType.SET) {
      throw new BadRequestException("Cannot modify official SET groups");
    }

    return await this.prisma.$transaction(async (tx) => {
      if (dto.removeItemIds?.length) {
        await tx.itemGroupMembership.deleteMany({
          where: {
            groupId,
            itemDetailsId: { in: dto.removeItemIds },
          },
        });
      }

      if (dto.addItemIds?.length) {
        await tx.itemGroupMembership.createMany({
          data: dto.addItemIds.map((itemDetailsId) => ({
            groupId,
            itemDetailsId,
          })),
          skipDuplicates: true,
        });
      }

      return await tx.itemGroup.update({
        where: { id: groupId },
        data: { name: dto.name, isPublic: dto.isPublic },
        include: {
          items: {
            include: { itemDetails: true },
          },
        },
      });
    });
  }

  async deleteItemGroup(groupId: string) {
    const group = await this.prisma.itemGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) throw new NotFoundException("Item group not found");
    if (group.type === ItemGroupType.SET) {
      throw new BadRequestException("Cannot delete official SET groups");
    }

    return await this.prisma.itemGroup.delete({
      where: { id: groupId },
    });
  }
}
