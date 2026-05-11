import {
  type PrismaService,
  PrismaService as PrismaServiceClass,
  PubSubService,
  type RedisService,
  RedisService as RedisServiceClass,
} from "@bloxswaps/nest";
import { type INestApplication, Logger } from "@nestjs/common";
import { SchedulerRegistry } from "@nestjs/schedule";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";
import { AppModule as ApiAppModule } from "../../api/src/app.module";
import { TradeService as ApiTradeService } from "../../api/src/modules/trade/trade.service";
import { AppModule as BotAppModule } from "../../bot/src/app.module";
import { AdbService } from "../../bot/src/modules/bot/adb.service";
import { BotService } from "../../bot/src/modules/bot/bot.service";
import { VipServerService } from "../../bot/src/modules/bot/vip-server.service";
import type { ItemDetailsCacheService } from "../../bot/src/modules/inventory/item-details-cache.service";
import { ItemDetailsCacheService as ItemDetailsCacheServiceClass } from "../../bot/src/modules/inventory/item-details-cache.service";
import { NotificationService } from "../../bot/src/modules/notification/notification.service";
import { RobloxBlockQueueService } from "../../bot/src/modules/roblox/roblox-block-queue.service";
import { CookieManagerService } from "../../bot/src/modules/social/cookie-manager.service";
import { FriendRequestService } from "../../bot/src/modules/social/friend-request.service";
import { SocialService } from "../../bot/src/modules/social/social.service";
import { SocialHttpService } from "../../bot/src/modules/social/social-http.service";
import { SocketIoGateway } from "../../bot/src/modules/socketio/socketio.gateway";
import type { TradeService } from "../../bot/src/modules/trade/trade.service";
import { TradeService as TradeServiceClass } from "../../bot/src/modules/trade/trade.service";
import type { EventManagerService } from "../../bot/src/modules/websocket/event-manager.service";
import { EventManagerService as EventManagerServiceClass } from "../../bot/src/modules/websocket/event-manager.service";
import type { GameSessionManagerService } from "../../bot/src/modules/websocket/game-session-manager.service";
import { GameSessionManagerService as GameSessionManagerServiceClass } from "../../bot/src/modules/websocket/game-session-manager.service";
import { WebSocketGateway } from "../../bot/src/modules/websocket/websocket.gateway";
import { WebSocketManagerService } from "../../bot/src/modules/websocket/websocket-manager.service";

export interface SimulationContext {
  // Bot side — `app` retained as the bot app for back-compat with existing
  // scenarios that call `sim.app.get(...)`.
  app: INestApplication;
  moduleRef: TestingModule;
  eventManager: EventManagerService;
  gameSessionManager: GameSessionManagerService;
  tradeService: TradeService;
  itemDetailsCache: ItemDetailsCacheService;
  notifications: NotificationMock;

  // API side — exposes the production trade pipeline so scenarios drive trades
  // through the same code path users hit (Lua allocation in Redis, persist to
  // Postgres, publish-quantity).
  apiApp: INestApplication;
  apiTradeService: ApiTradeService;

  // Shared infra (same physical Postgres/Redis as both apps).
  prisma: PrismaService;
  redis: RedisService;
}

export interface NotificationMock {
  calls: Array<{ message: string; webhook?: string }>;
  sendDiscordNotification: (message: string, webhook?: string) => Promise<void>;
}

interface BotBootstrap {
  app: INestApplication;
  moduleRef: TestingModule;
  eventManager: EventManagerService;
  gameSessionManager: GameSessionManagerService;
  tradeService: TradeService;
  itemDetailsCache: ItemDetailsCacheService;
  prisma: PrismaService;
  redis: RedisService;
}

async function bootstrapBot(
  notificationMock: NotificationMock,
): Promise<BotBootstrap> {
  const moduleRef = await Test.createTestingModule({
    imports: [BotAppModule],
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

    // === PUBSUB: Sim doesn't consume events; stub publish/subscribe ===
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
        getBotById: async (id: string) => ({
          id,
          name: `Bot-${id}`,
          enabled: true,
        }),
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
  app.useLogger(["error", "warn"]);
  await app.init();

  return {
    app,
    moduleRef,
    eventManager: moduleRef.get(EventManagerServiceClass),
    gameSessionManager: moduleRef.get(GameSessionManagerServiceClass),
    tradeService: moduleRef.get(TradeServiceClass),
    prisma: moduleRef.get(PrismaServiceClass),
    redis: moduleRef.get(RedisServiceClass),
    itemDetailsCache: moduleRef.get(ItemDetailsCacheServiceClass),
  };
}

interface ApiBootstrap {
  app: INestApplication;
  tradeService: ApiTradeService;
}

async function bootstrapApi(): Promise<ApiBootstrap> {
  const moduleRef = await Test.createTestingModule({
    imports: [ApiAppModule],
  })
    // PubSub also stubbed on the API side — sim doesn't observe published
    // quantity events; stops PublishQuantityStep from spamming Redis.
    .overrideProvider(PubSubService)
    .useValue({
      publish: async () => {},
      subscribe: async () => async () => {},
      disconnect: async () => {},
    })
    .compile();

  const app = moduleRef.createNestApplication();
  app.useLogger(["error", "warn"]);
  await app.init();

  // Kill every @Cron job registered by the API (price scraper, stat snapshots,
  // etc). Letting them fire mid-scenario would hit external endpoints and write
  // to the sim DB out-of-band.
  const scheduler = app.get(SchedulerRegistry);
  for (const name of scheduler.getCronJobs().keys()) {
    scheduler.deleteCronJob(name);
  }
  for (const name of scheduler.getIntervals()) {
    scheduler.deleteInterval(name);
  }
  for (const name of scheduler.getTimeouts()) {
    scheduler.deleteTimeout(name);
  }

  return {
    app,
    tradeService: app.get(ApiTradeService),
  };
}

export async function bootstrapSimulation(): Promise<SimulationContext> {
  const logger = new Logger("SimBootstrap");
  logger.log("Bootstrapping simulation (api + bot Nest apps)...");

  const notificationMock: NotificationMock = {
    calls: [],
    sendDiscordNotification: async (message: string, webhook?: string) => {
      notificationMock.calls.push({ message, webhook });
    },
  };

  const bot = await bootstrapBot(notificationMock);
  const api = await bootstrapApi();

  logger.log("Simulation context ready");

  return {
    app: bot.app,
    moduleRef: bot.moduleRef,
    eventManager: bot.eventManager,
    gameSessionManager: bot.gameSessionManager,
    tradeService: bot.tradeService,
    itemDetailsCache: bot.itemDetailsCache,
    notifications: notificationMock,
    apiApp: api.app,
    apiTradeService: api.tradeService,
    prisma: bot.prisma,
    redis: bot.redis,
  };
}
