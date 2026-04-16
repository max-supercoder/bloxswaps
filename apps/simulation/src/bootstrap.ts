import { type INestApplication, Logger } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";
import { AppModule } from "../../bot/src/app.module";
import type { EventManagerService } from "../../bot/src/modules/websocket/event-manager.service";
import type { GameSessionManagerService } from "../../bot/src/modules/websocket/game-session-manager.service";
import type { TradeService } from "../../bot/src/modules/trade/trade.service";
import type { ItemDetailsCacheService } from "../../bot/src/modules/inventory/item-details-cache.service";
import type { PrismaService } from "../../bot/src/modules/prisma/prisma.service";

// Import the actual classes for DI tokens
import { WebSocketGateway } from "../../bot/src/modules/websocket/websocket.gateway";
import { SocketIoGateway } from "../../bot/src/modules/socketio/socketio.gateway";
import { PubSubService } from "../../bot/src/modules/pubsub/pubsub.service";
import { NotificationService } from "../../bot/src/modules/notification/notification.service";
import { BotService } from "../../bot/src/modules/bot/bot.service";
import { AdbService } from "../../bot/src/modules/bot/adb.service";
import { VipServerService } from "../../bot/src/modules/bot/vip-server.service";
import { SocialHttpService } from "../../bot/src/modules/social/social-http.service";
import { CookieManagerService } from "../../bot/src/modules/social/cookie-manager.service";
import { FriendRequestService } from "../../bot/src/modules/social/friend-request.service";
import { SocialService } from "../../bot/src/modules/social/social.service";
import { RobloxBlockQueueService } from "../../bot/src/modules/roblox/roblox-block-queue.service";
import { WebSocketManagerService } from "../../bot/src/modules/websocket/websocket-manager.service";
import {
  WebSocketManagerService as WebSocketManagerServiceClass,
} from "../../bot/src/modules/websocket/websocket-manager.service";

// Re-import for type-only references
import {
  EventManagerService as EventManagerServiceClass,
} from "../../bot/src/modules/websocket/event-manager.service";
import {
  GameSessionManagerService as GameSessionManagerServiceClass,
} from "../../bot/src/modules/websocket/game-session-manager.service";
import {
  TradeService as TradeServiceClass,
} from "../../bot/src/modules/trade/trade.service";
import {
  ItemDetailsCacheService as ItemDetailsCacheServiceClass,
} from "../../bot/src/modules/inventory/item-details-cache.service";
import {
  PrismaService as PrismaServiceClass,
} from "../../bot/src/modules/prisma/prisma.service";

export interface SimulationContext {
  app: INestApplication;
  moduleRef: TestingModule;
  eventManager: EventManagerService;
  gameSessionManager: GameSessionManagerService;
  tradeService: TradeService;
  prisma: PrismaService;
  itemDetailsCache: ItemDetailsCacheService;
  notifications: NotificationMock;
}

export interface NotificationMock {
  calls: Array<{ message: string; webhook?: string }>;
  sendDiscordNotification: (message: string, webhook?: string) => Promise<void>;
}

export async function bootstrapSimulation(): Promise<SimulationContext> {
  const logger = new Logger("SimBootstrap");
  logger.log("Bootstrapping simulation with NestJS Test module...");

  // Track notification calls
  const notificationMock: NotificationMock = {
    calls: [],
    sendDiscordNotification: async (message: string, webhook?: string) => {
      notificationMock.calls.push({ message, webhook });
    },
  };

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    // === TRANSPORT: Don't start any servers ===
    .overrideProvider(WebSocketGateway)
    .useValue({
      onModuleInit: () => {},
      onModuleDestroy: () => {},
    })
    .overrideProvider(SocketIoGateway)
    .useValue({
      onModuleInit: () => {},
      onModuleDestroy: () => {},
      io: null,
    })

    // === PUBSUB: No Redis connection ===
    .overrideProvider(PubSubService)
    .useValue({
      publish: async () => {},
      subscribe: async () => async () => {},
      disconnect: async () => {},
    })

    // === NOTIFICATIONS: Count calls ===
    .overrideProvider(NotificationService)
    .useValue(notificationMock)

    // === BOT LIFECYCLE: Don't start bots or ADB ===
    .overrideProvider(BotService)
    .useValue({
      database: {
        getBotById: async (id: string) => ({ id, name: `Bot-${id}`, enabled: true }),
        getAllBots: async () => [],
        getLobbyOwner: async () => [],
        updateLinkCode: async () => {},
      },
      handleConnection: async () => {},
      handleDisconnection: async () => {},
      onModuleInit: () => {},
      onModuleDestroy: () => {},
      startBot: async () => {},
      stopBot: async () => {},
    })
    .overrideProvider(AdbService)
    .useValue({
      connectDevice: async () => {},
      disconnectDevice: async () => {},
      installApk: async () => {},
      launchApp: async () => {},
    })
    .overrideProvider(VipServerService)
    .useValue({
      getVipServers: async () => [],
      createVipServer: async () => ({}),
      resetVipServer: async () => {},
    })

    // === SOCIAL: No Roblox API calls ===
    .overrideProvider(SocialService)
    .useValue({
      sendFriendRequest: async () => {},
      initializeBotSocials: () => {},
      onModuleInit: () => {},
      onModuleDestroy: () => {},
      addToBlockQueue: () => {},
      clearBlocklist: async () => {},
      clearAllBlocklists: async () => {},
    })
    .overrideProvider(SocialHttpService)
    .useValue({
      sendFriendRequest: async () => {},
      unfriend: async () => {},
      getFriends: async () => [],
      getPlayerThumbnail: async () => "",
    })
    .overrideProvider(CookieManagerService)
    .useValue({
      getCookie: async () => "sim-fake-cookie",
      onModuleInit: async () => {},
    })
    .overrideProvider(FriendRequestService)
    .useValue({
      sendFriendRequest: async () => {},
      removeFriend: async () => {},
      setupAllListeners: () => {},
    })

    // === WEBSOCKET MANAGER: No real connections ===
    .overrideProvider(WebSocketManagerService)
    .useValue({
      registerConnection: () => {},
      removeConnection: () => {},
      getConnection: () => undefined,
      getAllConnections: () => new Map(),
      getAvailableBot: async () => null,
      sendMessage: async () => ({ success: true }),
      addBot: () => {},
    })

    // === ROBLOX: No game interaction ===
    .overrideProvider(RobloxBlockQueueService)
    .useValue({
      addDelayedBlock: () => {},
      clearDelayedBlock: () => {},
      setGameSessionManager: () => {},
      onModuleInit: () => {},
      onModuleDestroy: () => {},
    })

    .compile();

  const app = moduleRef.createNestApplication();

  // Suppress noisy NestJS logging during simulation
  app.useLogger(["error", "warn"]);

  await app.init();

  const context: SimulationContext = {
    app,
    moduleRef,
    eventManager: moduleRef.get(EventManagerServiceClass),
    gameSessionManager: moduleRef.get(GameSessionManagerServiceClass),
    tradeService: moduleRef.get(TradeServiceClass),
    prisma: moduleRef.get(PrismaServiceClass),
    itemDetailsCache: moduleRef.get(ItemDetailsCacheServiceClass),
    notifications: notificationMock,
  };

  logger.log("Simulation context ready");
  return context;
}
