import { DataCache } from "@api/src/common/utils/data-cache";
import { KeyedDataCache } from "@api/src/common/utils/keyed-data-cache";
import {
  ItemDetails,
  ItemGroup,
  ItemGroupType,
  Price,
  UserInventory,
} from "@bloxswaps/database";
import {
  CreateItemGroupRequestDto,
  ItemHoldersResponseDto,
  ItemWithGroupsResponseDto,
  RelatedItemsResponseDto,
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
import { subHours } from "date-fns";
import { Subject } from "rxjs";
import {
  ITEM_DETAILS_CACHE_TTL_MS,
  ITEM_HOLDERS_TTL_MS,
  PREVIOUS_MARKET_PRICES_CACHE_TTL_MS,
  QUANTITIES_CACHE_TTL_MS,
  RELATED_ITEMS_TTL_MS,
  SUPPLY_CACHE_TTL_MS,
  TOP_HOLDERS_LIMIT,
} from "./item.constants";
import { ItemQuantityMessageEvent } from "./item-quantity-message-event.interface";
import { buildItemSlugMap } from "./item-slug.util";

@Injectable()
export class ItemService implements OnModuleInit, OnModuleDestroy {
  private relatedItemsCaches = new KeyedDataCache<RelatedItemsResponseDto>(
    (itemDetailsId) => this.fetchRelatedItems(itemDetailsId),
    RELATED_ITEMS_TTL_MS,
    true,
  );

  private readonly itemQuantityUpdates =
    new Subject<ItemQuantityMessageEvent>();
  private unsubscribe?: () => Promise<void>;

  private itemDetailsCache = new DataCache(
    () => this.fetchItemsWithSlugs(),
    ITEM_DETAILS_CACHE_TTL_MS,
    true,
  );
  // Intentionally NOT staleWhileRefresh: fetchQuantities fans out hGetAll over
  // every bot inventory each refresh; blocking backpressures it. Stale-while-refresh
  // removed that throttle → Redis read storm → session eviction (2026-06-30).
  private quantitiesCache = new DataCache(
    () => this.fetchQuantities(),
    QUANTITIES_CACHE_TTL_MS,
  );
  private supplyCache = new DataCache(
    () => this.fetchSupply(),
    SUPPLY_CACHE_TTL_MS,
    true,
  );
  private previousMarketPricesCache = new DataCache(
    () => this.fetchPreviousMarketPrices(),
    PREVIOUS_MARKET_PRICES_CACHE_TTL_MS,
    true,
  );
  private holdersCaches = new KeyedDataCache<ItemHoldersResponseDto>(
    (itemDetailsId) => this.fetchHolders(itemDetailsId),
    ITEM_HOLDERS_TTL_MS,
    true,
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
   * The cached catalogue with live available quantities merged in.
   */
  async getItemsWithPrices() {
    // Get cached itemDetails (slugs already attached) and quantities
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

  /**
   * The cached item catalogue only: priced items with their latest price and slug.
   */
  async getCachedItemDetails() {
    return this.itemDetailsCache.get();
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
      // Unordered, Postgres returns rows in heap order, which drifts between
      // queries — that made slug assignment and value-sheet pagination unstable.
      orderBy: { id: "asc" },
    });
  }

  /**
   * Latest market price within the 24-48h window, used as the 24h-change
   * baseline. Anything older is too stale to count as a daily move, so those
   * items get no baseline (and a null priceChange24h).
   */
  private async fetchPreviousMarketPrices() {
    const cutoff = subHours(new Date(), 24);
    const oldestAllowed = subHours(cutoff, 24);
    const rows = await this.prisma.price.findMany({
      where: { createdAt: { gte: oldestAllowed, lte: cutoff } },
      orderBy: [{ itemDetailsId: "asc" }, { createdAt: "desc" }],
      distinct: ["itemDetailsId"],
      select: { itemDetailsId: true, marketPrice: true },
    });

    return new Map<Price["itemDetailsId"], Price["marketPrice"]>(
      rows.map((r) => [r.itemDetailsId, r.marketPrice]),
    );
  }

  // Attach conflict-free URL slugs once per refresh so inGameName stays private
  private async fetchItemsWithSlugs() {
    const items = await this.fetchItemsWithPrices();
    const slugMap = buildItemSlugMap(items);
    return items.map((item) => ({ ...item, slug: slugMap.get(item.id) }));
  }

  async fetchQuantities() {
    const items = await this.itemDetailsCache.get();
    return this.itemQuantityService.getQuantities(items);
  }

  /**
   * Throw unless every given item exists
   */
  async checkItemsExist(itemDetailsIds: ItemDetails["id"][]) {
    const existingItems = await this.prisma.itemDetails.count({
      where: { id: { in: itemDetailsIds } },
    });

    if (existingItems !== itemDetailsIds.length)
      throw new BadRequestException("One or more of these items do not exist");
  }

  // Serve from the slug-attached cache, preserving the requested id order
  async getItemsWithPricesByIds(itemIds: ItemDetails["id"][]) {
    const items = await this.itemDetailsCache.get();
    const itemsById = new Map<ItemDetails["id"], (typeof items)[number]>(
      items.map((item) => [item.id, item]),
    );
    return itemIds.flatMap((id) => itemsById.get(id) ?? []);
  }

  getItemQuantityUpdates() {
    return this.itemQuantityUpdates.asObservable();
  }

  // Item catalog merged with circulating supply and the 24h market-price delta for the value sheet
  async getValueSheetItems() {
    const [items, supplyMap, previousPrices] = await Promise.all([
      this.itemDetailsCache.get(),
      this.supplyCache.get(),
      this.previousMarketPricesCache.get(),
    ]);
    return items.map((item) => {
      const supply = supplyMap[item.id] ?? {
        circulatingSupply: 0,
        holderCount: 0,
      };
      const current = item.prices[0]?.marketPrice ?? null;
      const previous = previousPrices.get(item.id) ?? null;
      const priceChange24h =
        current && previous ? current.minus(previous) : null;
      return { ...item, ...supply, priceChange24h };
    });
  }

  private async fetchSupply() {
    const groups = await this.prisma.userInventory.groupBy({
      by: ["itemDetailsId"],
      _sum: { quantity: true },
      _count: { userId: true },
    });

    const result: Record<
      ItemDetails["id"],
      { circulatingSupply: UserInventory["quantity"]; holderCount: number }
    > = {};
    for (const group of groups) {
      result[group.itemDetailsId] = {
        circulatingSupply: group._sum.quantity ?? 0,
        holderCount: group._count.userId,
      };
    }
    return result;
  }

  async getItemHolders(itemDetailsId: ItemDetails["id"]) {
    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });

    if (!item) throw new NotFoundException("Item not found");

    return this.holdersCaches.get(itemDetailsId);
  }

  // Total supply counts every owner; the holders list is public profiles only
  private async fetchHolders(
    itemDetailsId: ItemDetails["id"],
  ): Promise<ItemHoldersResponseDto> {
    const [totals, holders] = await Promise.all([
      this.prisma.userInventory.aggregate({
        where: { itemDetailsId },
        _sum: { quantity: true },
        _count: { userId: true },
      }),
      this.prisma.userInventory.findMany({
        where: { itemDetailsId, user: { publicProfile: true } },
        orderBy: [{ quantity: "desc" }, { userId: "asc" }],
        take: TOP_HOLDERS_LIMIT,
        select: { quantity: true, user: true },
      }),
    ]);

    return {
      circulatingSupply: totals._sum.quantity ?? 0,
      holderCount: totals._count.userId,
      holders,
    };
  }

  async updateItemManualPrice(
    itemDetailsId: ItemDetails["id"],
    manualPrice: ItemDetails["manualPrice"],
  ) {
    return await this.prisma.itemDetails.update({
      where: { id: itemDetailsId },
      data: { manualPrice },
    });
  }

  async updateItemStockLimit(
    itemDetailsId: ItemDetails["id"],
    stockLimit: ItemDetails["stockLimit"],
  ) {
    return await this.prisma.itemDetails.update({
      where: { id: itemDetailsId },
      data: { stockLimit },
    });
  }

  async getRelatedItems(itemDetailsId: ItemDetails["id"]) {
    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });

    if (!item) throw new NotFoundException("Item not found");

    return this.relatedItemsCaches.get(itemDetailsId);
  }

  private async fetchRelatedItems(
    itemDetailsId: ItemDetails["id"],
  ): Promise<RelatedItemsResponseDto> {
    // 1. Get all public groups this item belongs to
    const memberships = await this.prisma.itemGroupMember.findMany({
      where: { itemDetailsId, group: { isPublic: true } },
      include: {
        group: true,
      },
    });

    if (memberships.length === 0) return { groups: [], items: [] };

    const groupIds = memberships.map((m) => m.groupId);

    // 2. Batch-fetch all members of those groups (excluding the queried item)
    const allMemberships = await this.prisma.itemGroupMember.findMany({
      where: {
        groupId: { in: groupIds },
        itemDetailsId: { not: itemDetailsId },
      },
      include: {
        itemDetails: true,
      },
    });

    // 3. Deduplicate items, collecting all groups each one shares with the queried item
    const itemMap = new Map<
      ItemDetails["id"],
      {
        details: ItemDetails;
        groupIds: Set<ItemGroup["id"]>;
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
    const items: ItemWithGroupsResponseDto[] = [...itemMap.values()]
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
    return this.prisma.itemGroup.findMany({
      include: {
        itemGroupMembers: {
          include: {
            itemDetails: true,
          },
        },
      },
    });
  }

  async createItemGroup(dto: CreateItemGroupRequestDto) {
    const { itemIds, ...rest } = dto;
    const group = await this.prisma.itemGroup.create({
      data: {
        ...rest,
        itemGroupMembers: {
          create: itemIds.map((itemDetailsId) => ({ itemDetailsId })),
        },
      },
      include: {
        itemGroupMembers: {
          include: { itemDetails: true },
        },
      },
    });
    this.relatedItemsCaches.invalidate();
    return group;
  }

  async updateItemGroup(
    groupId: ItemGroup["id"],
    dto: UpdateItemGroupRequestDto,
  ) {
    const group = await this.prisma.itemGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) throw new NotFoundException("Item group not found");
    if (group.type === ItemGroupType.SET) {
      throw new BadRequestException("Cannot modify official SET groups");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.itemIds) {
        // remove memberships that are no longer present
        await tx.itemGroupMember.deleteMany({
          where: {
            groupId,
            itemDetailsId: { notIn: dto.itemIds },
          },
        });

        // add new memberships
        await tx.itemGroupMember.createMany({
          data: dto.itemIds.map((itemDetailsId) => ({
            groupId,
            itemDetailsId,
          })),
          skipDuplicates: true,
        });
      }

      return tx.itemGroup.update({
        where: { id: groupId },
        data: { name: dto.name, isPublic: dto.isPublic },
        include: {
          itemGroupMembers: {
            include: { itemDetails: true },
          },
        },
      });
    });

    this.relatedItemsCaches.invalidate();
    return updated;
  }

  async deleteItemGroup(groupId: ItemGroup["id"]) {
    const group = await this.prisma.itemGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) throw new NotFoundException("Item group not found");
    if (group.type === ItemGroupType.SET)
      throw new BadRequestException("Cannot delete official SET groups");

    const deleted = await this.prisma.itemGroup.delete({
      where: { id: groupId },
    });
    this.relatedItemsCaches.invalidate();
    return deleted;
  }
}
