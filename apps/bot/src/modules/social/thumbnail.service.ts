import { PrismaService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import { Injectable } from "@nestjs/common";
import { CacheInstance } from "./social-cache.service";
import { SocialErrorService } from "./social-error.service";

/**
 * Thumbnail cache configuration
 */
const THUMBNAIL_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

/**
 * Thumbnail update result
 */
interface ThumbnailUpdateResult {
  botId: string;
  success: boolean;
  imageUrl?: string;
  error?: string;
}

/**
 * Unified thumbnail service for bot avatars and asset thumbnails
 * Handles caching, batch processing, and database updates
 */
@Injectable()
export class ThumbnailService {
  private readonly avatarCache = new CacheInstance<string>(THUMBNAIL_CACHE_TTL);

  constructor(
    private readonly roblox: RobloxClient,
    private readonly prisma: PrismaService,
    private readonly errorService: SocialErrorService,
  ) {}

  /**
   * Get bot avatar thumbnail with caching
   * @param botId Bot user ID
   * @param useCache Whether to use cached result
   * @returns Image URL or null if failed
   */
  async getBotAvatar(botId: string, useCache = true): Promise<string | null> {
    if (useCache) {
      const cached = this.avatarCache.get(botId);
      if (cached) return cached;
    }

    try {
      const thumbnailMap = await this.roblox.getUserHeadshots([Number(botId)]);
      const imageUrl = thumbnailMap.get(Number(botId));

      if (imageUrl) {
        this.avatarCache.set(botId, imageUrl);
        return imageUrl;
      }

      return null;
    } catch (error) {
      await this.errorService.logError(
        error,
        { operation: "Get Bot Avatar", botId },
        "medium",
        false,
      );
      return null;
    }
  }

  /**
   * Get multiple bot avatars in batch
   * @param botIds Array of bot user IDs
   * @param useCache Whether to use cached results
   * @returns Map of bot ID to image URL
   */
  async getBotAvatarsBatch(
    botIds: string[],
    useCache = true,
  ): Promise<Map<string, string>> {
    const results = new Map<string, string>();
    const uncachedBotIds: string[] = [];

    if (useCache) {
      for (const botId of botIds) {
        const cached = this.avatarCache.get(botId);
        if (cached) {
          results.set(botId, cached);
        } else {
          uncachedBotIds.push(botId);
        }
      }
    } else {
      uncachedBotIds.push(...botIds);
    }

    if (uncachedBotIds.length > 0) {
      try {
        const thumbnailMap = await this.roblox.getUserHeadshots(
          uncachedBotIds.map(Number),
        );

        for (const botId of uncachedBotIds) {
          const imageUrl = thumbnailMap.get(Number(botId));
          if (!imageUrl) continue;
          results.set(botId, imageUrl);
          this.avatarCache.set(botId, imageUrl);
        }
      } catch (error) {
        await this.errorService.logError(
          error,
          {
            operation: "Get Bot Avatars Batch",
            botCount: uncachedBotIds.length,
          },
          "medium",
        );
      }
    }

    return results;
  }

  /**
   * Update bot avatar in database
   * @param botId Bot user ID
   * @returns Update result
   */
  async updateBotAvatar(botId: string): Promise<ThumbnailUpdateResult> {
    try {
      const imageUrl = await this.getBotAvatar(botId, false); // Force fresh fetch

      if (!imageUrl) {
        return {
          botId,
          success: false,
          error: "Failed to fetch avatar thumbnail",
        };
      }

      let success = true;
      try {
        await this.prisma.bot.update({
          where: { id: botId },
          data: { image: imageUrl },
        });
      } catch (error) {
        success = false;
        await this.errorService.logError(
          error,
          { operation: "Update Bot Image", botId },
          "medium",
        );
      }

      return {
        botId,
        success,
        imageUrl: success ? imageUrl : undefined,
        error: success ? undefined : "Failed to update database",
      };
    } catch (error) {
      await this.errorService.logError(
        error,
        { operation: "Update Bot Avatar", botId },
        "medium",
      );

      return {
        botId,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Update multiple bot avatars in batch
   * @param botIds Array of bot user IDs
   * @returns Array of update results
   */
  async updateBotAvatarsBatch(
    botIds: string[],
  ): Promise<ThumbnailUpdateResult[]> {
    const results: ThumbnailUpdateResult[] = [];

    try {
      const thumbnailMap = await this.getBotAvatarsBatch(botIds, false);

      const updates: Array<{ botId: string; imageUrl: string }> = [];

      for (const botId of botIds) {
        const imageUrl = thumbnailMap.get(botId);
        if (imageUrl) {
          updates.push({ botId, imageUrl });
        } else {
          results.push({
            botId,
            success: false,
            error: "Failed to fetch avatar thumbnail",
          });
        }
      }

      for (const { botId, imageUrl } of updates) {
        let success = true;
        try {
          await this.prisma.bot.update({
            where: { id: botId },
            data: { image: imageUrl },
          });
        } catch (error) {
          success = false;
          await this.errorService.logError(
            error,
            { operation: "Update Bot Image", botId },
            "medium",
          );
        }
        results.push({
          botId,
          success,
          imageUrl: success ? imageUrl : undefined,
          error: success ? undefined : "Failed to update database",
        });
      }
    } catch (error) {
      await this.errorService.logError(
        error,
        {
          operation: "Update Bot Avatars Batch",
          botCount: botIds.length,
        },
        "high",
      );

      // Add error results for any remaining bots
      for (const botId of botIds) {
        if (!results.some((r) => r.botId === botId)) {
          results.push({
            botId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return results;
  }

  /**
   * Get asset thumbnails with caching
   * @param assetIds Array of asset IDs
   * @returns Map of asset ID to thumbnail URL
   */
  async getAssetThumbnails(
    assetIds: number[],
  ): Promise<Map<number, string> | undefined> {
    if (assetIds.length > 0) {
      try {
        const thumbnailMap = await this.roblox.getAssetThumbnails(assetIds);
        return thumbnailMap;
      } catch (error) {
        await this.errorService.logError(
          error,
          {
            operation: "Get Asset Thumbnails",
            assetCount: assetIds.length,
          },
          "medium",
        );
      }
    }
  }
}
