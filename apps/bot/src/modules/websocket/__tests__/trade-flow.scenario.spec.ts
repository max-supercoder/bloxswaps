import { BotTradeStatus, TradeRole, TradeStatus } from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  makeBotTrade,
  makeBotTradeItem,
  makeTradeAcceptMessage,
  makeTradeCancelledMessage,
  makeTradeCompletedMessage,
  makeTradeStartedMessage,
  makeTradeUpdatedMessage,
  makeUserTrade,
  makeWs,
} from "../../../test/test-helpers";
import { EventManagerService } from "../event-manager.service";
import { PlayerLeftHandler } from "../handlers/player/player-left.handler";
import { TradeAcceptRequestedHandler } from "../handlers/trade/trade-accept-requested.handler";
import { TradeCancelledHandler } from "../handlers/trade/trade-cancelled.handler";
import { TradeCompletedHandler } from "../handlers/trade/trade-completed.handler";
import { TradeIdTimeoutHandler } from "../handlers/trade/trade-id-timeout.handler";
import { TradeStartedHandler } from "../handlers/trade/trade-started.handler";
import { TradeUpdatedHandler } from "../handlers/trade/trade-updated.handler";
import type { TradeState } from "../websocket.types";

function createNoopHandler(eventName: string) {
  return {
    eventName,
    validate: vi.fn().mockResolvedValue(true),
    handle: vi.fn().mockResolvedValue(undefined),
  };
}

function createScenarioHarness() {
  const setup = createHandlerContextMock();
  const ws = makeWs();
  const tradeTimeoutService = {
    startTradeTimeout: vi.fn(),
    cancelTradeTimeout: vi.fn(),
  };
  const robloxBlockQueueService = {
    addDelayedBlock: vi.fn(),
    clearDelayedBlock: vi.fn(),
  };

  const botTrade = makeBotTrade({
    id: 123,
    status: BotTradeStatus.IN_PROGRESS,
    items: [
      makeBotTradeItem({
        name: "Seer",
        quantity: 1,
        role: TradeRole.USER,
        buyPrice: "10",
      }),
      makeBotTradeItem({
        name: "Laser",
        quantity: 1,
        role: TradeRole.APP,
        sellPrice: "12",
      }),
    ],
  });
  const parentTrade = makeUserTrade({
    id: "trade-1",
    status: TradeStatus.IN_PROGRESS,
    siteBalance: new Decimal(1000),
    botTrades: [botTrade],
  });
  botTrade.trade.user.siteBalance = new Decimal(1000);

  const botState: {
    botId: string;
    isConnected: boolean;
    isAuthenticated: boolean;
    currentTrade: TradeState | null;
    lastActivity: number;
    autoAcceptEnabled: boolean;
    gameData: null;
  } = {
    botId: "bot-1",
    isConnected: true,
    isAuthenticated: true,
    currentTrade: null,
    lastActivity: Date.now(),
    autoAcceptEnabled: true,
    gameData: null,
  };

  setup.mocks.gameSessionManager.getBotState.mockImplementation(() => botState);
  setup.mocks.gameSessionManager.createBotState.mockImplementation(
    () => botState,
  );
  setup.mocks.gameSessionManager.updateBotState.mockImplementation(
    (_botId, updates) => {
      Object.assign(botState, updates);
    },
  );
  setup.mocks.gameSessionManager.updateBotStateAndNotify.mockImplementation(
    (_botId, updates) => {
      Object.assign(botState, updates);
    },
  );
  setup.mocks.gameSessionManager.setBotTrade.mockImplementation(
    (_botId, tradeState) => {
      botState.currentTrade = tradeState;
    },
  );
  setup.mocks.gameSessionManager.clearBotTrade.mockImplementation(
    (_botId, expectedTradeId) => {
      if (
        expectedTradeId == null ||
        botState.currentTrade?.tradeId === expectedTradeId
      )
        botState.currentTrade = null;
    },
  );
  setup.mocks.gameSessionManager.shouldBotAcceptRequests.mockImplementation(
    () => !botState.currentTrade,
  );

  setup.mocks.botService.database.getBotById.mockResolvedValue({
    id: "bot-1",
    name: "BotOne",
  });

  setup.mocks.tradeService.getUserTrade.mockImplementation(async (username) =>
    parentTrade.status === TradeStatus.IN_PROGRESS &&
    username === parentTrade.user.robloxUsername
      ? parentTrade
      : null,
  );
  setup.mocks.tradeService.getBotTradeById.mockImplementation(async (id) =>
    id === botTrade.id ? botTrade : null,
  );
  setup.mocks.tradeService.getTradeById.mockImplementation(async (id) =>
    id === parentTrade.id ? parentTrade : null,
  );
  setup.mocks.tradeService.completeBotTrade.mockImplementation(async (id) => {
    if (id === botTrade.id) botTrade.status = BotTradeStatus.COMPLETED;
    return { success: true };
  });
  setup.mocks.tradeService.cancelEntireTrade.mockImplementation(
    async (id, reason) => {
      if (id === parentTrade.id) {
        parentTrade.status = TradeStatus.CANCELLED;
        parentTrade.cancelReason = reason;
        if (botTrade.status !== BotTradeStatus.COMPLETED)
          botTrade.status = BotTradeStatus.CANCELLED;
      }
      return { success: true };
    },
  );

  const eventManager = new EventManagerService(
    createNoopHandler("on_connect") as never,
    new TradeStartedHandler(setup.ctx, tradeTimeoutService as never),
    new TradeUpdatedHandler(setup.ctx),
    new TradeAcceptRequestedHandler(setup.ctx),
    new TradeCompletedHandler(
      setup.ctx,
      robloxBlockQueueService as never,
      tradeTimeoutService as never,
    ),
    new TradeCancelledHandler(
      setup.ctx,
      robloxBlockQueueService as never,
      tradeTimeoutService as never,
    ),
    new TradeIdTimeoutHandler(setup.ctx),
    createNoopHandler("player_joined") as never,
    new PlayerLeftHandler(setup.ctx, robloxBlockQueueService as never),
    createNoopHandler("update_item_details") as never,
    createNoopHandler("disconnect_modal") as never,
    createNoopHandler("debug_log") as never,
  );
  eventManager.onModuleInit();

  return {
    setup,
    ws,
    eventManager,
    botState,
    botTrade,
    parentTrade,
    tradeTimeoutService,
    robloxBlockQueueService,
  };
}

describe("Trade Flow Scenarios", () => {
  it("runs the normal trade flow from start to completion", async () => {
    const h = createScenarioHarness();

    const startResult = await h.eventManager.handleEvent(
      "trade_started",
      makeTradeStartedMessage({
        gameData: {
          userInventory: [
            {
              inGameName: "Seer",
              quantity: 1,
              type: "Weapons",
            },
          ],
          botInventory: [
            {
              inGameName: "Laser",
              quantity: 1,
              type: "Weapons",
            },
          ],
        },
      }),
      h.ws,
    );
    const updateResult = await h.eventManager.handleEvent(
      "trade_updated",
      makeTradeUpdatedMessage({
        botTradeId: 123,
        userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
        botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      }),
      h.ws,
    );
    const acceptResult = await h.eventManager.handleEvent(
      "trade_accept_requested",
      makeTradeAcceptMessage({
        botTradeId: 123,
        tradeItems: {
          userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
          botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
        },
      }),
      h.ws,
    );
    const completedResult = await h.eventManager.handleEvent(
      "trade_completed",
      makeTradeCompletedMessage({
        botTradeId: 123,
        userId: "1001",
        tradeItems: {
          userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
          botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
        },
      }),
      h.ws,
    );

    expect(startResult).toBe(true);
    expect(updateResult).toBe(true);
    expect(acceptResult).toBe(true);
    expect(completedResult).toBe(true);

    expect(
      h.setup.mocks.gameSessionManager.addItemsToTrade,
    ).toHaveBeenCalledWith("bot-1", [
      { name: "Laser", quantity: 1, category: "Weapons" },
    ]);
    expect(h.setup.mocks.gameSessionManager.acceptTrade).toHaveBeenCalledWith(
      "bot-1",
    );
    expect(h.setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      123,
      "bot-1",
    );
    expect(h.tradeTimeoutService.startTradeTimeout).toHaveBeenCalledWith(
      123,
      "db-user-1",
      "bot-1",
      expect.any(Number),
      h.setup.mocks.gameSessionManager,
    );
    expect(h.tradeTimeoutService.cancelTradeTimeout).toHaveBeenCalledWith(123);
    expect(h.botTrade.status).toBe(BotTradeStatus.COMPLETED);
    expect(h.botState.currentTrade).toBeNull();
  });

  it("runs the normal trade flow from start to clean cancellation", async () => {
    const h = createScenarioHarness();

    await h.eventManager.handleEvent(
      "trade_started",
      makeTradeStartedMessage({
        gameData: {
          userInventory: [
            {
              inGameName: "Seer",
              quantity: 1,
              type: "Weapons",
            },
          ],
          botInventory: [
            {
              inGameName: "Laser",
              quantity: 1,
              type: "Weapons",
            },
          ],
        },
      }),
      h.ws,
    );
    await h.eventManager.handleEvent(
      "trade_updated",
      makeTradeUpdatedMessage({
        botTradeId: 123,
        userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
        botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      }),
      h.ws,
    );

    h.setup.mocks.gameSessionManager.getUserInventory
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
        },
      });

    const cancelledResult = await h.eventManager.handleEvent(
      "trade_cancelled",
      makeTradeCancelledMessage({ botTradeId: 123 }),
      h.ws,
    );

    expect(cancelledResult).toBe(true);
    expect(h.setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      h.parentTrade.id,
      expect.anything(),
    );
    expect(h.setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(h.tradeTimeoutService.cancelTradeTimeout).toHaveBeenCalledWith(123);
    expect(h.botTrade.status).toBe(BotTradeStatus.CANCELLED);
    expect(h.parentTrade.status).toBe(TradeStatus.CANCELLED);
    expect(h.botState.currentTrade).toBeNull();
  });
});
