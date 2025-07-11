/**
 * Thumbnail Service
 * Unified service for all thumbnail operations (bot avatars and asset thumbnails)
 */

import { DEFAULTS } from '../constants/index.js';
import { HttpService } from '../utils/http.service.js';
import { DatabaseService } from '../utils/database.service.js';
import { ErrorService } from '../utils/error.service.js';
import { CacheManager } from '../utils/cache.manager.js';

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
export class ThumbnailService {
  private static instance: ThumbnailService;
  private readonly httpService = HttpService.getInstance();
  private readonly databaseService = DatabaseService.getInstance();
  private readonly errorService = ErrorService.getInstance();
  private readonly avatarCache = new CacheManager<string>(THUMBNAIL_CACHE_TTL);
  private readonly assetCache = new CacheManager<string>(THUMBNAIL_CACHE_TTL);

  /**
   * Get the singleton instance
   */
  static getInstance(): ThumbnailService {
    if (!ThumbnailService.instance) {
      ThumbnailService.instance = new ThumbnailService();
    }
    return ThumbnailService.instance;
  }

  /**
   * Get bot avatar thumbnail with caching
   * @param botId Bot user ID
   * @param size Thumbnail size (default: 180x180)
   * @param useCache Whether to use cached result
   * @returns Image URL or null if failed
   */
  async getBotAvatar(
    botId: string,
    size: string = DEFAULTS.thumbnailSize,
    useCache = true
  ): Promise<string | null> {
    const cacheKey = `${botId}-${size}`;
    
    // Check cache first
    if (useCache) {
      const cached = this.avatarCache.get(cacheKey);
      if (cached) return cached;
    }

    try {
      const thumbnailMap = await this.httpService.fetchUserAvatars([botId], size);
      const imageUrl = thumbnailMap.get(botId);
      
      if (imageUrl) {
        this.avatarCache.set(cacheKey, imageUrl);
        return imageUrl;
      }
      
      return null;
    } catch (error) {
      await this.errorService.logError(
        error,
        { operation: 'Get Bot Avatar', botId, size },
        'medium',
        false
      );
      return null;
    }
  }

  /**
   * Get multiple bot avatars in batch
   * @param botIds Array of bot user IDs
   * @param size Thumbnail size (default: 180x180)
   * @param useCache Whether to use cached results
   * @returns Map of bot ID to image URL
   */
  async getBotAvatarsBatch(
    botIds: string[],
    size: string = DEFAULTS.thumbnailSize,
    useCache = true
  ): Promise<Map<string, string>> {
    const results = new Map<string, string>();
    const uncachedBotIds: string[] = [];

    // Check cache for each bot
    if (useCache) {
      for (const botId of botIds) {
        const cacheKey = `${botId}-${size}`;
        const cached = this.avatarCache.get(cacheKey);
        if (cached) {
          results.set(botId, cached);
        } else {
          uncachedBotIds.push(botId);
        }
      }
    } else {
      uncachedBotIds.push(...botIds);
    }

    // Fetch uncached thumbnails
    if (uncachedBotIds.length > 0) {
      try {
        const thumbnailMap = await this.httpService.fetchUserAvatars(uncachedBotIds, size);
        
        for (const [botId, imageUrl] of thumbnailMap.entries()) {
          results.set(botId, imageUrl);
          
          // Cache the result
          const cacheKey = `${botId}-${size}`;
          this.avatarCache.set(cacheKey, imageUrl);
        }
      } catch (error) {
        await this.errorService.logError(
          error,
          { operation: 'Get Bot Avatars Batch', botCount: uncachedBotIds.length, size },
          'medium'
        );
      }
    }

    return results;
  }

  /**
   * Update bot avatar in database
   * @param botId Bot user ID
   * @param size Thumbnail size (default: 180x180)
   * @returns Update result
   */
  async updateBotAvatar(
    botId: string,
    size: string = DEFAULTS.thumbnailSize
  ): Promise<ThumbnailUpdateResult> {
    try {
      const imageUrl = await this.getBotAvatar(botId, size, false); // Force fresh fetch
      
      if (!imageUrl) {
        return {
          botId,
          success: false,
          error: 'Failed to fetch avatar thumbnail',
        };
      }

      const success = await this.databaseService.updateBotImage(botId, imageUrl);
      
      return {
        botId,
        success,
        imageUrl: success ? imageUrl : undefined,
        error: success ? undefined : 'Failed to update database',
      };
    } catch (error) {
      await this.errorService.logError(
        error,
        { operation: 'Update Bot Avatar', botId, size },
        'medium'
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
   * @param size Thumbnail size (default: 180x180)
   * @returns Array of update results
   */
  async updateBotAvatarsBatch(
    botIds: string[],
    size: string = DEFAULTS.thumbnailSize
  ): Promise<ThumbnailUpdateResult[]> {
    const results: ThumbnailUpdateResult[] = [];

    try {
      // Fetch all avatars in batch
      const thumbnailMap = await this.getBotAvatarsBatch(botIds, size, false);
      
      // Prepare database updates
      const updates: Array<{ botId: string; imageUrl: string }> = [];
      
      for (const botId of botIds) {
        const imageUrl = thumbnailMap.get(botId);
        if (imageUrl) {
          updates.push({ botId, imageUrl });
        } else {
          results.push({
            botId,
            success: false,
            error: 'Failed to fetch avatar thumbnail',
          });
        }
      }

      // Update database in batch
      const successCount = await this.databaseService.updateBotImagesBatch(updates);
      
      // Create results for successful updates
      let successIndex = 0;
      for (const { botId, imageUrl } of updates) {
        const success = successIndex < successCount;
        results.push({
          botId,
          success,
          imageUrl: success ? imageUrl : undefined,
          error: success ? undefined : 'Failed to update database',
        });
        if (success) successIndex++;
      }
      
    } catch (error) {
      await this.errorService.logError(
        error,
        { operation: 'Update Bot Avatars Batch', botCount: botIds.length, size },
        'high'
      );
      
      // Add error results for any remaining bots
      for (const botId of botIds) {
        if (!results.some(r => r.botId === botId)) {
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
   * @param size Thumbnail size (default: 250x250)
   * @param useCache Whether to use cached results
   * @returns Array of thumbnail URLs in the same order as input
   */
  async getAssetThumbnails(
    assetIds: number[],
    size: string = DEFAULTS.assetThumbnailSize,
    useCache = true
  ): Promise<string[]> {
    const results: string[] = [];
    const uncachedAssetIds: number[] = [];
    const assetIndexMap = new Map<number, number>();

    // Check cache and build index map
    for (let i = 0; i < assetIds.length; i++) {
      const assetId = assetIds[i];
      const cacheKey = `${assetId}-${size}`;
      assetIndexMap.set(assetId, i);
      
      if (useCache) {
        const cached = this.assetCache.get(cacheKey);
        if (cached) {
          results[i] = cached;
        } else {
          uncachedAssetIds.push(assetId);
        }
      } else {
        uncachedAssetIds.push(assetId);
      }
    }

    // Fetch uncached thumbnails
    if (uncachedAssetIds.length > 0) {
      try {
        const thumbnailMap = await this.httpService.fetchAssetThumbnails(uncachedAssetIds, size);
        
        for (const [assetId, imageUrl] of thumbnailMap.entries()) {
          const index = assetIndexMap.get(assetId);
          if (index !== undefined) {
            results[index] = imageUrl;
            
            // Cache the result
            const cacheKey = `${assetId}-${size}`;
            this.assetCache.set(cacheKey, imageUrl);
          }
        }
      } catch (error) {
        await this.errorService.logError(
          error,
          { operation: 'Get Asset Thumbnails', assetCount: uncachedAssetIds.length, size },
          'medium'
        );
      }
    }

    // Fill in empty results with empty strings
    return assetIds.map((_, index) => results[index] || '');
  }

  /**
   * Clear thumbnail caches
   */
  clearCaches(): void {
    this.avatarCache.clear();
    this.assetCache.clear();
  }

  /**
   * Get cache statistics
   * @returns Cache statistics
   */
  getCacheStats() {
    return {
      avatarCache: this.avatarCache.getStats(),
      assetCache: this.assetCache.getStats(),
    };
  }

  /**
   * Get service statistics
   * @returns Service statistics
   */
  getStats() {
    return {
      service: 'ThumbnailService',
      caches: this.getCacheStats(),
      config: {
        cacheTTL: THUMBNAIL_CACHE_TTL,
        defaultAvatarSize: DEFAULTS.thumbnailSize,
        defaultAssetSize: DEFAULTS.assetThumbnailSize,
      },
    };
  }
}
