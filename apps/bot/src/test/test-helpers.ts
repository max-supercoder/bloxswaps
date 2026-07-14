import { BotTradeStatus, TradeRole, TradeStatus } from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import { vi } from "vitest";
import type { BotWebSocket } from "../common/types/connection.types";
import type {
  BotTradeWithAllRelations,
  TradeWithAllRelations,
} from "../modules/trade/trade.types";
import type { HandlerContext } from "../modules/websocket/handlers/handler-context.service";
import type {
  OnConnectMessage,
  TradeAcceptRequestedMessage,
  TradeCancelledMessage,
  TradeCompletedMessage,
  TradeIdTimeoutMessage,
  TradeItem,
  TradeStartedMessage,
  TradeUpdatedMessage,
} from "../modules/websocket/schemas";
import type { PlayerLeftMessage } from "../modules/websocket/schemas/player";
import type { TradeState } from "../modules/websocket/websocket.types";

export function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

export async function flushPromises(): Promise<void> {
  await new Promise<void>((resolve) => setImmediate(resolve));
}

function makeTradeItem(overrides: Partial<TradeItem> = {}): TradeItem {
  return {
    name: "Seer",
    quantity: 1,
    category: "Weapons",
    ...overrides,
  };
}

export function makeTradeState(
  overrides: Partial<TradeState> = {},
): TradeState {
  return {
    tradeId: 123,
    userId: "db-user-1",
    robloxUserId: "1001",
    robloxUsername: "TraderOne",
    botItemsAdded: false,
    userItems: [],
    botItems: [],
    expectedItems: [makeTradeItem()],
    expectedBotItems: [],
    gameData: {
      userInventory: [],
      botInventory: [],
    },
    ...overrides,
  };
}

type BotTradeItemOverrides = {
  name?: string;
  quantity?: number;
  role?: TradeRole;
  category?: string;
  buyPrice?: string;
  sellPrice?: string;
};

export function makeBotTradeItem(overrides: BotTradeItemOverrides = {}) {
  const {
    name = "Seer",
    quantity = 1,
    role = TradeRole.USER,
    category = "Weapons",
    buyPrice = "10",
    sellPrice = "12",
  } = overrides;

  return {
    quantity,
    tradeRole: role,
    itemDetails: {
      inGameName: name,
      type: category,
      availableQuantity: 10,
      totalQuantity: 10,
    },
    price: {
      buyPrice,
      sellPrice,
      marketPrice: buyPrice,
    },
  };
}

type BotTradeFactoryOptions = {
  id?: number;
  botId?: string;
  tradeId?: string;
  status?: BotTradeStatus;
  executionOrder?: number;
  robloxUserId?: string;
  robloxUsername?: string;
  databaseUserId?: string;
  items?: ReturnType<typeof makeBotTradeItem>[];
};

export function makeBotTrade(
  overrides: BotTradeFactoryOptions = {},
): BotTradeWithAllRelations {
  const {
    id = 123,
    botId = "bot-1",
    tradeId = "trade-1",
    status = BotTradeStatus.IN_PROGRESS,
    executionOrder = 1,
    robloxUserId = "1001",
    robloxUsername = "TraderOne",
    databaseUserId = "db-user-1",
    items = [makeBotTradeItem()],
  } = overrides;

  return {
    id,
    botId,
    tradeId,
    executionOrder,
    status,
    items,
    trade: {
      id: tradeId,
      userId: databaseUserId,
      user: {
        id: databaseUserId,
        robloxUserId,
        robloxUsername,
      },
    },
  } as unknown as BotTradeWithAllRelations;
}

type UserTradeFactoryOptions = {
  id?: string;
  status?: TradeStatus;
  robloxUserId?: string;
  robloxUsername?: string;
  databaseUserId?: string;
  siteBalance?: Decimal;
  botTrades?: BotTradeWithAllRelations[];
};

export function makeUserTrade(
  overrides: UserTradeFactoryOptions = {},
): TradeWithAllRelations {
  const {
    id = "trade-1",
    status = TradeStatus.IN_PROGRESS,
    robloxUserId = "1001",
    robloxUsername = "TraderOne",
    databaseUserId = "db-user-1",
    siteBalance = new Decimal(1000),
    botTrades = [makeBotTrade()],
  } = overrides;

  return {
    id,
    status,
    cancelReason: null,
    affiliateTrade: null,
    user: {
      id: databaseUserId,
      robloxUserId,
      robloxUsername,
      robloxDisplayName: robloxUsername,
      siteBalance,
      appliedAffiliateCode: null,
    },
    botTrades,
  } as unknown as TradeWithAllRelations;
}

export function makeTradeStartedMessage(
  overrides: Partial<TradeStartedMessage> = {},
): TradeStartedMessage {
  return {
    type: "trade_started",
    botId: "bot-1",
    userId: "1001",
    username: "TraderOne",
    gameData: {
      userInventory: [
        {
          inGameName: "Seer",
          quantity: 1,
          type: "Weapons",
        },
      ],
      botInventory: [],
    },
    ...overrides,
  };
}

export function makeTradeUpdatedMessage(
  overrides: Partial<TradeUpdatedMessage> = {},
): TradeUpdatedMessage {
  return {
    type: "trade_updated",
    botId: "bot-1",
    botTradeId: 123,
    userId: "1001",
    userItems: [makeTradeItem()],
    botItems: [makeTradeItem({ name: "Laser" })],
    ...overrides,
  };
}

export function makeTradeAcceptMessage(
  overrides: Partial<TradeAcceptRequestedMessage> = {},
): TradeAcceptRequestedMessage {
  return {
    type: "trade_accept_requested",
    botId: "bot-1",
    botTradeId: 123,
    tradeItems: {
      userItems: [makeTradeItem()],
      botItems: [],
    },
    ...overrides,
  };
}

export function makeTradeCompletedMessage(
  overrides: Partial<TradeCompletedMessage> = {},
): TradeCompletedMessage {
  return {
    type: "trade_completed",
    botId: "bot-1",
    botTradeId: 123,
    userId: "1001",
    receivedItems: [],
    tradeItems: {
      userItems: [makeTradeItem()],
      botItems: [],
    },
    ...overrides,
  };
}

export function makeTradeCancelledMessage(
  overrides: Partial<TradeCancelledMessage> = {},
): TradeCancelledMessage {
  return {
    type: "trade_cancelled",
    botId: "bot-1",
    botTradeId: 123,
    ...overrides,
  };
}

export function makeTradeIdTimeoutMessage(
  overrides: Partial<TradeIdTimeoutMessage> = {},
): TradeIdTimeoutMessage {
  return {
    type: "trade_id_timeout",
    botId: "bot-1",
    ...overrides,
  };
}

export function makePlayerLeftMessage(
  overrides: Partial<PlayerLeftMessage> = {},
): PlayerLeftMessage {
  return {
    type: "player_left",
    botId: "bot-1",
    displayName: "TraderOne",
    username: "TraderOne",
    playerId: 1001,
    ...overrides,
  };
}

type QuantityEntry = { name: string; category: string; quantity: number };

export function makeQuantities(
  entries: QuantityEntry[],
): Record<string, number> {
  const quantities: Record<string, number> = {};
  for (const e of entries) {
    quantities[`${e.name}:${e.category}`] = e.quantity;
  }
  return quantities;
}

export function mockBotInventoryQuantities(
  gameSessionManager: Record<string, ReturnType<typeof vi.fn>>,
  quantities: Record<string, number>,
): void {
  gameSessionManager.getBotInventoryQuantities.mockResolvedValue({
    success: true,
    data: { quantities },
  });
}

export function makeOnConnectMessage(
  overrides: Partial<OnConnectMessage> = {},
): OnConnectMessage {
  return {
    type: "on_connect",
    botId: "bot-1",
    id: "bot-1",
    authToken: "test-token",
    ...overrides,
  };
}

export function makeWs(id = "bot-1"): BotWebSocket {
  return {
    id,
    isAuthenticated: true,
    readyState: 1,
    close: vi.fn(),
    on: vi.fn(),
  } as unknown as BotWebSocket;
}

export function createHandlerContextMock(): {
  ctx: HandlerContext;
  mocks: {
    gameSessionManager: Record<string, ReturnType<typeof vi.fn>>;
    tradeService: Record<string, ReturnType<typeof vi.fn>>;
    inventoryService: Record<string, ReturnType<typeof vi.fn>>;
    userService: Record<string, ReturnType<typeof vi.fn>>;
    botService: {
      handleConnection: ReturnType<typeof vi.fn>;
      handleDisconnection: ReturnType<typeof vi.fn>;
    };
    socialService: Record<string, ReturnType<typeof vi.fn>>;
    notificationService: Record<string, ReturnType<typeof vi.fn>>;
    itemDetailsCache: Record<string, ReturnType<typeof vi.fn>>;
    prisma: { bot: Record<string, ReturnType<typeof vi.fn>> };
  };
} {
  const gameSessionManager = {
    getBotState: vi.fn(),
    setBotTrade: vi.fn(),
    clearBotTrade: vi.fn(),
    sendStateUpdate: vi.fn().mockResolvedValue(undefined),
    updateBotState: vi.fn(),
    updateBotStateAndNotify: vi.fn(),
    recordTradeEvent: vi.fn(),
    formatTradeHistory: vi.fn().mockReturnValue("history"),
    getTradeHistory: vi.fn().mockReturnValue([]),
    getUserInventory: vi.fn().mockResolvedValue({
      success: true,
      data: { items: [] },
    }),
    acceptTrade: vi.fn().mockResolvedValue({ success: true }),
    declineTrade: vi.fn().mockResolvedValue({ success: true }),
    cancelTrade: vi.fn().mockResolvedValue({ success: true }),
    addItemsToTrade: vi.fn().mockResolvedValue({ success: true }),
    sendUserMessage: vi.fn().mockResolvedValue({ success: true }),
    sendTradeRequest: vi.fn().mockResolvedValue({ success: true }),
    getAllLobbyPlayers: vi.fn().mockResolvedValue([]),
    getBotInventoryQuantities: vi.fn().mockResolvedValue({
      success: true,
      data: { quantities: {} },
    }),
    createBotState: vi.fn(),
    sendBotAction: vi.fn().mockResolvedValue({ success: true }),
    deleteSettlementJournal: vi.fn().mockResolvedValue({ success: true }),
  };

  const tradeService = {
    getBotTradeById: vi.fn(),
    getBotTradesByUser: vi.fn().mockResolvedValue([]),
    getTradeById: vi.fn(),
    getUserTrade: vi.fn(),
    completeBotTrade: vi.fn().mockResolvedValue({ success: true }),
    cancelEntireTrade: vi.fn().mockResolvedValue({ success: true }),
  };

  const inventoryService = {
    updateUserInventory: vi.fn().mockResolvedValue(undefined),
    syncBotInventory: vi.fn().mockResolvedValue(undefined),
    recentInventoryRequest: vi.fn().mockResolvedValue({
      recentRequestId: null,
    }),
  };

  const userService = {};

  const botService = {
    handleConnection: vi.fn(),
    handleDisconnection: vi.fn(),
  };

  const prisma = {
    bot: {
      findUnique: vi.fn(),
    },
  };

  const socialService = {
    sendFriendRequest: vi.fn().mockResolvedValue(undefined),
    initializeBotSocials: vi.fn(),
  };

  const notificationService = {
    sendDiscordNotification: vi.fn().mockResolvedValue(undefined),
  };

  const itemDetailsCache = {
    getDisplayName: vi.fn((name: string) => name),
  };

  const ctx = {
    gameSessionManager,
    tradeService,
    inventoryService,
    userService,
    botService,
    socialService,
    notificationService,
    itemDetailsCache,
    prisma,
  } as unknown as HandlerContext;

  return {
    ctx,
    mocks: {
      gameSessionManager,
      tradeService,
      inventoryService,
      userService,
      botService,
      socialService,
      notificationService,
      itemDetailsCache,
      prisma,
    },
  };
}
