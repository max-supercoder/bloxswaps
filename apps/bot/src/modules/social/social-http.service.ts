import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";
import {
  DEFAULTS,
  ROBLOX_ENDPOINTS,
  SOCIALS_CONFIG,
} from "./constants/social.constants";
import { RetryService } from "./retry.service";

/**
 * Configuration for HTTP requests
 */
interface HttpRequestConfig extends AxiosRequestConfig {
  retries?: number;
  retryDelay?: number;
  useRetry?: boolean;
}

/**
 * Response structure for thumbnail requests
 */
interface ThumbnailResponse {
  data: Array<{
    targetId: number;
    imageUrl: string;
    state: string;
  }>;
}

/**
 * Response structure for private servers
 */
interface PrivateServerResponse {
  data: Array<{
    id: string;
    name: string;
    players: Array<{ id: number; name: string }>;
    maxPlayers: number;
    playing: number;
  }>;
}

/**
 * Unified HTTP service for all external API calls
 * Provides consistent error handling, retries, and configuration
 */
@Injectable()
export class SocialHttpService {
  private readonly logger = new Logger(SocialHttpService.name);
  private readonly proxyUrl: string;
  private readonly proxyKey: string;
  private readonly proxyEnabled: boolean;

  constructor(
    private readonly retryService: RetryService,
    private readonly configService: ConfigService,
  ) {
    this.proxyUrl = this.configService.get<string>(
      "PROXY_URL",
      "https://proxy.bloxswaps.com",
    );
    this.proxyKey = this.configService.get<string>("PROXY_KEY", "");
    this.proxyEnabled =
      this.configService.get<string>("PROXY_ENABLED") === "true";
  }

  private buildProxyUrl(host: string, path: string): string {
    if (this.proxyEnabled) return `${this.proxyUrl}${path}`;
    return `https://${host}${path}`;
  }

  private buildProxyHeaders(host: string): Record<string, string> {
    if (!this.proxyEnabled) return {};
    return { hostname: host, PROXYKEY: this.proxyKey };
  }

  /**
   * Make a basic HTTP request with optional retry logic
   * @param config Request configuration
   * @returns Response data
   */
  async makeRequest<T>(config: HttpRequestConfig): Promise<T> {
    const {
      retries = SOCIALS_CONFIG.retry.maxAttempts,
      retryDelay = SOCIALS_CONFIG.retry.initialDelay,
      useRetry = true,
      ...axiosConfig
    } = config;

    if (useRetry) {
      return await this.retryService.withBackoff(
        async () => {
          const response: AxiosResponse<T> = await axios(axiosConfig);
          return response.data;
        },
        retries,
        retryDelay,
        (error) => this.retryService.isNetworkError(error),
      );
    } else {
      const response: AxiosResponse<T> = await axios(axiosConfig);
      return response.data;
    }
  }

  /**
   * Make an authenticated request with Roblox cookie
   * @param url Request URL
   * @param cookie Roblox authentication cookie
   * @param config Additional request configuration
   * @returns Response data
   */
  async makeAuthenticatedRequest<T>(
    url: string,
    cookie: string,
    config: HttpRequestConfig = {},
  ): Promise<T> {
    const { headers: extraHeaders, ...restConfig } = config;
    return await this.makeRequest<T>({
      url,
      ...restConfig,
      headers: {
        Cookie: `.ROBLOSECURITY=${cookie}`,
        Accept: "application/json",
        ...extraHeaders,
      },
    });
  }

  /**
   * Fetch user avatar thumbnails from Roblox
   * @param userIds Array of user IDs
   * @param size Thumbnail size (default: 180x180)
   * @returns Map of user ID to image URL
   */
  async fetchUserAvatars(
    userIds: string[],
    size: string = DEFAULTS.thumbnailSize,
  ): Promise<Map<string, string>> {
    const thumbnailMap = new Map<string, string>();

    if (userIds.length === 0) return thumbnailMap;

    try {
      const response = await this.makeRequest<ThumbnailResponse>({
        url: `${ROBLOX_ENDPOINTS.thumbnails}?size=${size}&format=png&userIds=${userIds.join(",")}`,
        method: "GET",
      });

      response.data?.forEach(({ targetId, imageUrl }) => {
        if (imageUrl) thumbnailMap.set(String(targetId), imageUrl);
      });
    } catch (error) {
      this.logger.error("Failed to fetch user avatars:", error);
    }

    return thumbnailMap;
  }

  /**
   * Fetch asset thumbnails from Roblox
   * @param assetIds Array of asset IDs
   * @param size Thumbnail size (default: 250x250)
   * @returns Map of asset ID to image URL
   */
  async fetchAssetThumbnails(
    assetIds: number[],
    size: string = DEFAULTS.assetThumbnailSize,
  ): Promise<Map<number, string>> {
    const thumbnailMap = new Map<number, string>();

    if (assetIds.length === 0) return thumbnailMap;

    try {
      // Process in batches to avoid URL length limits
      for (
        let i = 0;
        i < assetIds.length;
        i += SOCIALS_CONFIG.concurrency.thumbnailBatchSize
      ) {
        const batch = assetIds.slice(
          i,
          i + SOCIALS_CONFIG.concurrency.thumbnailBatchSize,
        );

        try {
          const response = await this.makeRequest<ThumbnailResponse>({
            url: `${ROBLOX_ENDPOINTS.assetThumbnails}?assetIds=${batch.join(",")}&size=${size}&format=Png`,
            method: "GET",
          });

          for (const { targetId, imageUrl } of response.data) {
            if (imageUrl) thumbnailMap.set(targetId, imageUrl);
          }
        } catch (batchError) {
          this.logger.error(
            `Error fetching asset thumbnail batch ${i}-${i + SOCIALS_CONFIG.concurrency.thumbnailBatchSize}:`,
            batchError,
          );
        }
      }
    } catch (error) {
      this.logger.error("Failed to fetch asset thumbnails:", error);
    }

    return thumbnailMap;
  }

  /**
   * Fetch private servers for a game
   * @param placeId Game place ID
   * @param cookie Authentication cookie
   * @returns Private server data
   */
  async fetchPrivateServers(
    placeId: string,
    cookie: string,
  ): Promise<PrivateServerResponse> {
    const host = "games.roblox.com";
    const path = `/v1/games/${placeId}/private-servers?cursor=&sortOrder=Desc&excludeFullGames=false`;
    return await this.makeAuthenticatedRequest<PrivateServerResponse>(
      this.buildProxyUrl(host, path),
      cookie,
      { headers: this.buildProxyHeaders(host) },
    );
  }

  /**
   * Check if a bot is present in any private server
   * @param placeId Game place ID
   * @param botId Bot user ID
   * @param cookie Authentication cookie
   * @returns True if bot is found in any server
   */
  async isBotInLobby(
    placeId: string,
    botId: string,
    cookie: string,
  ): Promise<boolean> {
    try {
      const response = await this.fetchPrivateServers(placeId, cookie);
      const botNumericId = Number(botId);

      for (const server of response.data) {
        if (server.players && Array.isArray(server.players)) {
          const isBotInServer = server.players.some(
            (player) => player.id === botNumericId,
          );
          if (isBotInServer) return true;
        }
      }

      return false;
    } catch (error) {
      this.logger.error(
        `Error checking bot presence in lobby for ${botId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get request statistics (for monitoring)
   * @returns Basic statistics about HTTP requests
   */
  getStats() {
    return {
      service: "SocialHttpService",
      endpoints: {
        thumbnails: ROBLOX_ENDPOINTS.thumbnails,
        assetThumbnails: ROBLOX_ENDPOINTS.assetThumbnails,
        privateServers: ROBLOX_ENDPOINTS.privateServers,
      },
      config: {
        maxRetries: SOCIALS_CONFIG.retry.maxAttempts,
        initialDelay: SOCIALS_CONFIG.retry.initialDelay,
        thumbnailBatchSize: SOCIALS_CONFIG.concurrency.thumbnailBatchSize,
      },
    };
  }
}
