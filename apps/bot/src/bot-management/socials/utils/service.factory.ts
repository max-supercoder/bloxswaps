/**
 * Service Factory
 * Centralized factory for creating and managing service instances with proper dependency injection
 */

import { Bot } from '@bloxswaps/database';
import { SOCIALS_CONFIG } from '../constants/index.js';

// Import utility services
import { CacheManager } from './cache.manager.js';
import { ConcurrencyManager } from './concurrency.manager.js';
import { DatabaseService } from './database.service.js';
import { ErrorService } from './error.service.js';
import { HttpService } from './http.service.js';
import { NotificationService } from './notification.service.js';

// Import business services
import { CookieManager } from '../services/cookie.manager.js';
import { FriendRequestManager } from '../services/friend-request.manager.js';
import { ThumbnailService } from '../services/thumbnail.service.js';
import { UserBlockingService } from '../services/user-blocking.service.js';

/**
 * Service container interface
 */
export interface ServiceContainer {
  // Utility services
  notificationService: NotificationService;
  httpService: HttpService;
  databaseService: DatabaseService;
  errorService: ErrorService;
  concurrencyManager: ConcurrencyManager;
  lobbyOwnersCache: CacheManager<Bot[]>;
  
  // Business services
  cookieManager: CookieManager;
  friendRequestManager: FriendRequestManager;
  userBlockingService: UserBlockingService;
  thumbnailService: ThumbnailService;
}

/**
 * Service factory configuration
 */
interface ServiceFactoryConfig {
  maxConcurrency?: number;
  lobbyOwnersCacheTTL?: number;
  enableErrorTracking?: boolean;
  enableNotifications?: boolean;
}

/**
 * Centralized service factory for dependency injection and service management
 * Ensures proper initialization order and dependency resolution
 */
export class ServiceFactory {
  private static instance: ServiceFactory;
  private services: ServiceContainer | null = null;
  private config: ServiceFactoryConfig;

  private constructor(config: ServiceFactoryConfig = {}) {
    this.config = {
      maxConcurrency: SOCIALS_CONFIG.concurrency.maxParallel,
      lobbyOwnersCacheTTL: SOCIALS_CONFIG.cache.lobbyOwners,
      enableErrorTracking: true,
      enableNotifications: true,
      ...config,
    };
  }

  /**
   * Get the singleton instance
   * @param config Optional configuration for first-time initialization
   */
  static getInstance(config?: ServiceFactoryConfig): ServiceFactory {
    if (!ServiceFactory.instance) {
      ServiceFactory.instance = new ServiceFactory(config);
    }
    return ServiceFactory.instance;
  }

  /**
   * Initialize all services with proper dependency injection
   * @returns Service container with all initialized services
   */
  initializeServices(): ServiceContainer {
    if (this.services) {
      return this.services;
    }

    // Initialize utility services first (no dependencies)
    const notificationService = NotificationService.getInstance();
    const httpService = HttpService.getInstance();
    const databaseService = DatabaseService.getInstance();
    const errorService = ErrorService.getInstance();
    
    // Initialize managers with configuration
    const concurrencyManager = new ConcurrencyManager(this.config.maxConcurrency!);
    const lobbyOwnersCache = new CacheManager<Bot[]>(this.config.lobbyOwnersCacheTTL!);

    // Initialize business services with dependencies
    const cookieManager = new CookieManager();
    const friendRequestManager = new FriendRequestManager(cookieManager);
    const userBlockingService = new UserBlockingService(cookieManager);
    const thumbnailService = ThumbnailService.getInstance();

    // Create service container
    this.services = {
      // Utility services
      notificationService,
      httpService,
      databaseService,
      errorService,
      concurrencyManager,
      lobbyOwnersCache,
      
      // Business services
      cookieManager,
      friendRequestManager,
      userBlockingService,
      thumbnailService,
    };

    return this.services;
  }

  /**
   * Get initialized services (throws if not initialized)
   * @returns Service container
   */
  getServices(): ServiceContainer {
    if (!this.services) {
      throw new Error('Services not initialized. Call initializeServices() first.');
    }
    return this.services;
  }

  /**
   * Get a specific service by name
   * @param serviceName Name of the service to retrieve
   * @returns The requested service
   */
  getService<K extends keyof ServiceContainer>(serviceName: K): ServiceContainer[K] {
    const services = this.getServices();
    return services[serviceName];
  }

  /**
   * Check if services are initialized
   * @returns True if services are initialized
   */
  isInitialized(): boolean {
    return this.services !== null;
  }

  /**
   * Reinitialize services (useful for testing or configuration changes)
   * @param newConfig Optional new configuration
   * @returns New service container
   */
  reinitialize(newConfig?: ServiceFactoryConfig): ServiceContainer {
    this.services = null;
    if (newConfig) {
      this.config = { ...this.config, ...newConfig };
    }
    return this.initializeServices();
  }

  /**
   * Get service health status
   * @returns Health status of all services
   */
  async getHealthStatus(): Promise<Record<string, any>> {
    if (!this.services) {
      return { status: 'not_initialized' };
    }

    const { databaseService, httpService, errorService, thumbnailService } = this.services;

    try {
      const [
        dbHealth,
        httpStats,
        errorStats,
        thumbnailStats,
      ] = await Promise.all([
        databaseService.healthCheck(),
        Promise.resolve(httpService.getStats()),
        Promise.resolve(errorService.getErrorStats()),
        Promise.resolve(thumbnailService.getStats()),
      ]);

      return {
        status: 'healthy',
        database: { healthy: dbHealth },
        http: httpStats,
        errors: errorStats,
        thumbnails: thumbnailStats,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Get service configuration
   * @returns Current service configuration
   */
  getConfig(): ServiceFactoryConfig {
    return { ...this.config };
  }

  /**
   * Update service configuration
   * @param newConfig New configuration values
   */
  updateConfig(newConfig: Partial<ServiceFactoryConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Shutdown all services gracefully
   */
  async shutdown(): Promise<void> {
    if (!this.services) return;

    try {
      // Stop recovery service
      this.services.userBlockingService.stopRecoveryService();
      
      // Clean up friend request listeners
      this.services.friendRequestManager.cleanupAllListeners();
      
      // Clear caches
      this.services.lobbyOwnersCache.clear();
      this.services.thumbnailService.clearCaches();
      
      // Clear error tracking
      this.services.errorService.clearErrorTracking();
      
      console.log('All services shut down gracefully');
    } catch (error) {
      console.error('Error during service shutdown:', error);
    } finally {
      this.services = null;
    }
  }

  /**
   * Create a minimal service container for testing
   * @returns Minimal service container with mocked dependencies
   */
  static createTestContainer(): Partial<ServiceContainer> {
    const notificationService = NotificationService.getInstance();
    const concurrencyManager = new ConcurrencyManager(1);
    const lobbyOwnersCache = new CacheManager<Bot[]>(60000);
    
    return {
      notificationService,
      concurrencyManager,
      lobbyOwnersCache,
    };
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ServiceFactory.instance = null as any;
  }
}
