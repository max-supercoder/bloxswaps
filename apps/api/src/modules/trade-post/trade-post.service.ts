import {
  Prisma,
  TradePost,
  TradePostItemRole,
  User,
} from "@bloxswaps/database";
import { TradePostItemRequestDto, TradePostRequestDto } from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { subDays, subHours } from "date-fns";
import { InventoryService } from "../inventory/inventory.service";
import { ItemService } from "../item/item.service";
import {
  MAX_ALLOWED_ACTIVE_TRADE_POSTS,
  TRADE_POST_ACTIVE_TTL_DAYS,
  TRADE_POST_INVENTORY_IMPORT_INTERVAL_DAYS,
  TRADE_POST_REFRESH_TIMEOUT_HOURS,
} from "./trade-post.constants";

@Injectable()
export class TradePostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly itemService: ItemService,
  ) {}

  /**
   * Create a trade post, if the user is within their active post limit
   */
  async createTradePost(
    userId: User["id"],
    tradePostRequest: TradePostRequestDto,
  ) {
    const { offeredItems, requestedItems } = await this.validateAndExtractItems(
      userId,
      tradePostRequest,
    );

    // Counting and creating must be atomic, or concurrent requests both pass the limit
    return await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

      await this.checkUserActiveTradePostCount(userId, tx);

      // If all checks out, then let them create the trade
      return await tx.tradePost.create({
        data: {
          userId,
          // For fast searching
          offeredItemIds: offeredItems.map((item) => item.itemDetailsId),
          requestedItemIds: requestedItems.map((item) => item.itemDetailsId),
          tradePostItems: {
            createMany: {
              data: tradePostRequest.items,
            },
          },
        },
        include: { user: true, tradePostItems: true },
      });
    });
  }

  /**
   * Get a particular trade post
   */
  async getTradePost(tradePostId: TradePost["id"], userId?: User["id"]) {
    const tradePost = await this.prisma.tradePost.findFirst({
      where: { id: tradePostId },
      include: {
        user: true,
        tradePostItems: true,
      },
    });

    if (!tradePost || (tradePost.deletedAt && tradePost.userId !== userId))
      throw new NotFoundException("Trade post not found");

    return tradePost;
  }

  /**
   * Replace a post's items, if the user requesting it owns it
   */
  async updateTradePost(
    tradePostId: TradePost["id"],
    userId: User["id"],
    tradePostRequest: TradePostRequestDto,
  ) {
    await this.getOwnedTradePost(tradePostId, userId);

    const { offeredItems, requestedItems } = await this.validateAndExtractItems(
      userId,
      tradePostRequest,
    );

    return await this.prisma.$transaction(async (tx) => {
      await tx.tradePostItem.deleteMany({ where: { tradePostId } });

      return await tx.tradePost.update({
        where: { id: tradePostId, userId, deletedAt: null },
        data: {
          tradePostItems: { createMany: { data: tradePostRequest.items } },
          offeredItemIds: offeredItems.map((item) => item.itemDetailsId),
          requestedItemIds: requestedItems.map((item) => item.itemDetailsId),
        },
        include: { user: true, tradePostItems: true },
      });
    });
  }

  /**
   * Soft delete a post, if the user requesting it owns it
   */
  async deleteTradePost(tradePostId: TradePost["id"], userId: User["id"]) {
    const { count } = await this.prisma.tradePost.updateMany({
      where: {
        deletedAt: null, // Hasn't been previously deleted
        id: tradePostId,
        userId,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    if (!count) throw new NotFoundException("Trade post not found");
  }

  /**
   * Refresh trade post lastRefreshedAt for higher priority search ordering
   */
  async refreshTradePost(tradePostId: TradePost["id"], userId: User["id"]) {
    const tradePost = await this.getOwnedTradePost(tradePostId, userId);

    if (
      tradePost.lastRefreshedAt >=
      subHours(new Date(), TRADE_POST_REFRESH_TIMEOUT_HOURS)
    )
      throw new BadRequestException(
        `Trade post can only be refreshed every ${TRADE_POST_REFRESH_TIMEOUT_HOURS} hours`,
      );

    return await this.prisma.tradePost.update({
      where: {
        id: tradePostId,
      },
      data: {
        lastRefreshedAt: new Date(),
      },
      include: {
        user: true,
        tradePostItems: true,
      },
    });
  }

  /**
   * Get a live post that the user owns, or throw
   */
  private async getOwnedTradePost(
    tradePostId: TradePost["id"],
    userId: User["id"],
  ) {
    const tradePost = await this.prisma.tradePost.findFirst({
      where: { id: tradePostId, userId, deletedAt: null },
    });

    if (!tradePost) throw new NotFoundException("Trade post not found");

    return tradePost;
  }

  /**
   * Run every trade post check, returning the items split by role
   */
  private async validateAndExtractItems(
    userId: User["id"],
    tradePostRequest: TradePostRequestDto,
  ) {
    const { offeredItems, requestedItems } =
      this.getOfferedAndRequestedItems(tradePostRequest);

    // Checks throw if something isn't right
    this.checkItemOfferedAndRequested(offeredItems, requestedItems);
    this.checkNoDuplicateItems(tradePostRequest);
    await this.itemService.checkItemsExist(
      tradePostRequest.items.map((item) => item.itemDetailsId),
    );
    await this.checkImportedInventory(userId);
    await this.checkUserOwnsOfferedItems(userId, offeredItems);

    return { offeredItems, requestedItems };
  }

  /**
   * Separate the offered items and requested items
   */
  private getOfferedAndRequestedItems(tradePostRequest: TradePostRequestDto) {
    return {
      offeredItems: tradePostRequest.items.filter(
        (item) => item.tradeRole === TradePostItemRole.OFFERED,
      ),
      requestedItems: tradePostRequest.items.filter(
        (item) => item.tradeRole === TradePostItemRole.REQUESTED,
      ),
    };
  }

  /**
   * Check that there are items on both sides of the trade
   */
  private checkItemOfferedAndRequested(
    offeredItems: TradePostItemRequestDto[],
    requestedItems: TradePostItemRequestDto[],
  ) {
    if (!offeredItems.length || !requestedItems.length)
      throw new BadRequestException(
        "A trade post needs at least one offered and one requested item",
      );
  }

  /**
   * Check that there are no duplicate items in the trade, on all sides
   */
  private checkNoDuplicateItems(tradePostRequest: TradePostRequestDto) {
    const distinctItems = new Set(
      tradePostRequest.items.map((item) => item.itemDetailsId),
    );

    if (distinctItems.size !== tradePostRequest.items.length)
      throw new BadRequestException(
        "An item can only appear once in a trade post",
      );
  }

  /**
   * Check that the user doesn't have too many other active trade posts
   */
  private async checkUserActiveTradePostCount(
    userId: User["id"],
    client: Prisma.TransactionClient,
  ) {
    const activeTradePosts = await client.tradePost.count({
      where: {
        userId,
        deletedAt: null,
        createdAt: {
          gt: subDays(new Date(), TRADE_POST_ACTIVE_TTL_DAYS),
        },
      },
    });

    if (activeTradePosts >= MAX_ALLOWED_ACTIVE_TRADE_POSTS)
      throw new BadRequestException(
        `Maximum of ${MAX_ALLOWED_ACTIVE_TRADE_POSTS} active trade posts reached. Delete a trade post and try again`,
      );
  }

  /**
   * Check that the user has imported their inventory in the required time
   */
  private async checkImportedInventory(userId: User["id"]) {
    const lastFulfilledInventoryRequest =
      await this.inventoryService.getLastFulfilledInventoryRequest(userId);

    if (
      !lastFulfilledInventoryRequest ||
      !lastFulfilledInventoryRequest.completedAt
    )
      throw new BadRequestException("You must first import your inventory");

    if (
      lastFulfilledInventoryRequest.completedAt <
      subDays(new Date(), TRADE_POST_INVENTORY_IMPORT_INTERVAL_DAYS)
    )
      throw new BadRequestException(
        "Previous inventory import is stale. Please re-import your inventory",
      );
  }

  /**
   * Check that the user owns the items that they are offering up, in sufficient quantities
   */
  private async checkUserOwnsOfferedItems(
    userId: User["id"],
    offeredItems: TradePostItemRequestDto[],
  ) {
    const owned = await this.inventoryService.getUserInventoryQuantities(
      userId,
      offeredItems.map((item) => item.itemDetailsId),
    );

    for (const { itemDetailsId, quantity } of offeredItems) {
      if ((owned.get(itemDetailsId) ?? 0) < quantity)
        throw new BadRequestException(
          `Your imported inventory does not have the ${quantity} of an offered item that you are posting`,
        );
    }
  }
}
