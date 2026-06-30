import {
  type Bot,
  type ItemDetails,
  ItemRarity,
  type User,
} from "@bloxswaps/database";
import {
  ItemQuantityService,
  PrismaService,
  PubSubService,
  RedisService,
} from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import type { z } from "zod";
import { INVENTORY_DETAILS_BATCH_SIZE } from "../../constants/trade.constants";
import {
  BotInventorySchema,
  ItemDetailsSchema,
  ItemsMapSchema,
} from "../../schemas";
import { ThumbnailService } from "../social/thumbnail.service";
import type { IncomingItemDetails } from "../websocket/schemas/inventory";

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly itemQuantityService: ItemQuantityService,
    private readonly thumbnailService: ThumbnailService,
    private readonly pubSub: PubSubService,
  ) {}

  /**
   * Bulk create or update item details without touching bot inventory
   * @param data Dictionary of item details
   * @returns Boolean indicating success
   */
  async storeItemDetails(data: { items: Record<string, IncomingItemDetails> }) {
    try {
      if (!data.items)
        throw new Error("Invalid items format - no items provided");

      // Extract all assetIds for thumbnail fetching
      const assetIds: number[] = [];

      // Collect all asset IDs
      for (const [_, item] of Object.entries(data.items)) {
        const assetId = Number(item.assetId);
        if (!Number.isNaN(assetId) && assetId > 0) assetIds.push(assetId);
      }

      // Get thumbnails for all assets at once
      const thumbnailResults =
        await this.thumbnailService.getAssetThumbnails(assetIds);

      if (!thumbnailResults)
        throw new Error("Failed to fetch thumbnails for item details");

      // Prepare items with image URLs
      const updatedItems: Record<string, Partial<ItemDetails>> = {};

      // Process each item using the asset ID for direct lookup
      for (const [itemName, itemDetails] of Object.entries(data.items)) {
        const assetId = Number(itemDetails.assetId);

        // Get thumbnail directly using the asset ID
        const imageUrl = thumbnailResults.get(assetId) || "";

        // Add the item with its image URL
        updatedItems[itemName] = {
          ...itemDetails,
          image: imageUrl,
          rarity:
            ItemRarity[itemDetails.rarity as keyof typeof ItemRarity] ??
            ItemRarity.COMMON,
        };
      }

      // Database operations
      try {
        // Convert dictionary to array with inGameName
        const itemsArray = Object.entries(updatedItems).map(
          ([inGameName, details]) => ({
            inGameName,
            ...details,
          }),
        );

        const validatedItems = itemsArray.map((item) =>
          ItemDetailsSchema.parse(item),
        );
        const updatedItemIds: string[] = [];

        // Process all items with batched upsert operations
        const validItemsToProcess = validatedItems.filter(
          (item) => !!item.inGameName,
        );

        for (
          let i = 0;
          i < validItemsToProcess.length;
          i += INVENTORY_DETAILS_BATCH_SIZE
        ) {
          const batch = validItemsToProcess.slice(
            i,
            i + INVENTORY_DETAILS_BATCH_SIZE,
          );

          const batchResults = await this.prisma.$transaction(async (tx) => {
            const batchPromises = batch.map(async (validItem) => {
              try {
                const BLOCKED_IMAGE =
                  "https://t4.rbxcdn.com/180DAY-8bdcd57878e4ba66da6fad1b4c3b94f3";
                const imageUrl =
                  validItem.image === BLOCKED_IMAGE
                    ? undefined
                    : validItem.image;

                const item = await tx.itemDetails.upsert({
                  where: {
                    inGameName_type: {
                      inGameName: validItem.inGameName,
                      type: validItem.type,
                    },
                  },
                  update: {
                    assetId: validItem.assetId,
                    image: imageUrl,
                  },
                  create: {
                    inGameName: validItem.inGameName,
                    displayName: validItem.displayName,
                    type: validItem.type,
                    year: validItem.year,
                    image: validItem.image,
                    assetId: validItem.assetId,
                    rarity: validItem.rarity,
                    chroma: validItem.chroma,
                    stockLimit:
                      validItem.type === "Pet" || validItem.type === "Misc"
                        ? 10
                        : 189,
                  },
                });

                return item;
              } catch (error) {
                this.logger.error(
                  `Failed to upsert item ${validItem.inGameName}:`,
                  error,
                );
                throw error;
              }
            });

            return Promise.all(batchPromises);
          });

          // Collect all updated item IDs
          updatedItemIds.push(...batchResults.map((item) => item.id));
        }
        return { success: true };
      } catch (error) {
        this.logger.error("Failed to update item details:", error);
        throw error;
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error("Failed to sync item details", { error, data });
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Set user inventory
   * @param robloxUsername User username
   * @param items Array of inventory items
   */
  async updateUserInventory(
    robloxUsername: User["robloxUsername"],
    items: z.infer<typeof ItemsMapSchema>,
  ) {
    try {
      const validatedItems = ItemsMapSchema.parse(items);

      // Find the user by robloxUsername (case-insensitive)
      const user = await this.prisma.user.findFirst({
        where: {
          robloxUsername: {
            equals: robloxUsername,
          },
        },
      });

      if (!user) {
        this.logger.error(
          `User not found for robloxUsername: ${robloxUsername}`,
        );
        return { success: false };
      }

      // Find the most recent pending inventory request
      const { recentRequestId } =
        await this.recentInventoryRequest(robloxUsername);

      // Get all existing items that are in the inventory
      const [existingWeaponsAndMiscItems, existingPets] =
        await this.prisma.$transaction(async (tx) => {
          const weaponsAndMiscItems: string[] = [];
          const pets: string[] = [];
          for (const item of validatedItems) {
            if (item.type === "Pet") {
              pets.push(item.inGameName);
            } else {
              weaponsAndMiscItems.push(item.inGameName);
            }
          }

          return Promise.all([
            tx.itemDetails.findMany({
              where: {
                inGameName: { in: weaponsAndMiscItems },
              },
            }),
            tx.itemDetails.findMany({
              where: { inGameName: { in: pets }, type: "Pet" },
            }),
          ]);
        });

      // Build the new inventory entries from the validated items
      const userInventoryCreate: Array<{
        itemDetailsId: ItemDetails["id"];
        userId: User["id"];
        quantity: number;
      }> = [];
      for (const item of validatedItems) {
        // Skip if item doesn't exist
        const existsInPets = existingPets.some(
          (pet) => pet.inGameName === item.inGameName,
        );
        const existsInWeaponsAndMiscItems = existingWeaponsAndMiscItems.some(
          (existingItem) => existingItem.inGameName === item.inGameName,
        );

        if (!existsInPets && !existsInWeaponsAndMiscItems) {
          this.logger.log(`item not found in item details: ${item.inGameName}`);
          continue;
        }

        const itemDetails = existsInPets
          ? existingPets.find((pet) => pet.inGameName === item.inGameName)
          : existingWeaponsAndMiscItems.find(
              (existingItem) => existingItem.inGameName === item.inGameName,
            );

        if (!itemDetails) {
          this.logger.error(
            `item not found in item details: ${item.inGameName}`,
          );
          continue;
        }

        // Create new user inventory entry
        userInventoryCreate.push({
          itemDetailsId: itemDetails.id,
          userId: user.id,
          quantity: item.quantity,
        });
      }

      // Replace the user's inventory atomically. The per-user advisory lock
      // serializes concurrent syncs so the delete + create can't interleave and
      // double-write — the cause of the duplicate user_inventory rows.
      await this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
          await tx.userInventory.deleteMany({ where: { userId: user.id } });
          if (userInventoryCreate.length > 0) {
            await tx.userInventory.createMany({ data: userInventoryCreate });
          }
        },
        { timeout: 15000 },
      );

      // Mark and announce completion only after the inventory reflects the new state
      if (recentRequestId) {
        await this.prisma.inventoryRequest.update({
          where: {
            id: recentRequestId,
          },
          data: {
            completedAt: new Date(),
          },
        });
        this.pubSub
          .publish("inventory:request:completed", {
            requestId: recentRequestId,
            userId: user.id,
          })
          .catch((error) =>
            this.logger.error(
              "Failed to publish inventory:request:completed",
              error,
            ),
          );
      }
      return { success: true };
    } catch (error) {
      this.logger.error("Failed to update user inventory", { error });
      return { success: false };
    }
  }

  /**
   * Check if user has a recent inventory request
   * @param robloxUsername User's Roblox username
   * @returns Object with request id and pending status
   */
  async recentInventoryRequest(
    robloxUsername: User["robloxUsername"],
  ): Promise<{ recentRequestId?: string; hasPendingRequest: boolean }> {
    try {
      const recentRequest = await this.prisma.inventoryRequest.findFirst({
        where: { user: { robloxUsername }, completedAt: null },
        orderBy: { createdAt: "desc" },
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest =
        recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequestId: recentRequest?.id,
        hasPendingRequest,
      };
    } catch (error) {
      this.logger.error("Failed to check inventory request status", {
        error,
        robloxUsername,
      });
      return { hasPendingRequest: false };
    }
  }

  /**
   * Push the bot's current inventory snapshot to redis. Resolves received items
   * to their itemDetails IDs (Postgres remains source of truth for IDs and
   * stockLimit), snapshots the existing redis hash so we can compute the union
   * of affected itemDetailsIds, applies the diff atomically, then publishes
   * fresh quantities for the union.
   */
  async syncBotInventory(data: z.infer<typeof BotInventorySchema>) {
    const validatedData = BotInventorySchema.parse(data);

    const itemDetailsRows = validatedData.items.length
      ? await this.prisma.itemDetails.findMany({
          where: {
            OR: validatedData.items.map(({ inGameName, type }) => ({
              inGameName,
              type,
            })),
          },
          select: { id: true, inGameName: true, type: true, stockLimit: true },
        })
      : [];

    const detailsLookup = new Map<string, (typeof itemDetailsRows)[number]>();
    for (const row of itemDetailsRows)
      detailsLookup.set(`${row.inGameName}:${row.type}`, row);

    const items: Record<ItemDetails["id"], number> = {};
    const newItemIds = new Set<ItemDetails["id"]>();
    for (const item of validatedData.items) {
      const details = detailsLookup.get(`${item.inGameName}:${item.type}`);
      if (!details) {
        this.logger.warn(
          `Item ${item.inGameName} (${item.type}) not found in database`,
        );
        continue;
      }
      items[details.id] = (items[details.id] ?? 0) + item.quantity;
      newItemIds.add(details.id);
    }

    const beforeIds = await this.redis
      .getClient()
      .hKeys(`bot:${validatedData.id}:inventory`);

    await this.redis.syncBotInventory(validatedData.id, items);

    const affectedIds = new Set<ItemDetails["id"]>([
      ...beforeIds,
      ...newItemIds,
    ]);
    if (affectedIds.size === 0) return;

    const affected = await this.prisma.itemDetails.findMany({
      where: { id: { in: [...affectedIds] } },
      select: { id: true, stockLimit: true },
    });

    await this.itemQuantityService.publishQuantities(affected);
  }

  /**
   * Get user inventory from database
   * @param robloxUserId User ID
   * @returns User inventory as dictionary format
   */
  async getUserInventory(robloxUserId: User["robloxUserId"]) {
    try {
      const userInventory = await this.prisma.userInventory.findMany({
        where: { user: { robloxUserId } },
        include: {
          itemDetails: {
            select: {
              inGameName: true,
            },
          },
        },
      });

      // Convert to dictionary format: { itemName: { quantity: number } }
      const inventoryDict: Record<string, number> = {};

      for (const item of userInventory) {
        inventoryDict[item.itemDetails.inGameName] = item.quantity;
      }

      return inventoryDict;
    } catch (error) {
      this.logger.error("Error getting user inventory:", error);
      return null;
    }
  }

  /**
   * Get bot inventory from redis, joined with itemDetails for display fields.
   */
  async getBotInventory(botId: Bot["id"]) {
    try {
      const raw = await this.redis
        .getClient()
        .hGetAll(`bot:${botId}:inventory`);
      const ids = Object.keys(raw);
      if (ids.length === 0) return {};

      const rows = await this.prisma.itemDetails.findMany({
        where: { id: { in: ids } },
        select: { id: true, inGameName: true, type: true },
      });

      const dict: Record<string, { quantity: number; type: string }> = {};
      for (const row of rows) {
        dict[row.inGameName] = {
          quantity: Number(raw[row.id]) || 0,
          type: row.type,
        };
      }
      return dict;
    } catch (error) {
      this.logger.error("Error getting bot inventory:", error);
      return null;
    }
  }
}
