import {
  BotTradeStatus,
  TradeCancelReason,
  TradeRole,
} from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  deferred,
  flushPromises,
  makeBotTrade,
  makeBotTradeItem,
  makeTradeStartedMessage,
  makeTradeState,
  makeUserTrade,
} from "../../../../../test/test-helpers";
import { TradeStartedHandler } from "../../../handlers/trade/trade-started.handler";

describe("TradeStartedHandler", () => {
  it("sets live trade state and starts the timeout when trade setup succeeds", async () => {
    const setup = createHandlerContextMock();
    const tradeTimeoutService = {
      startTradeTimeout: vi.fn(),
    };
    const handler = new TradeStartedHandler(
      setup.ctx,
      tradeTimeoutService as never,
    );
    const botTrade = makeBotTrade({
      id: 321,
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
    const userTrade = makeUserTrade({
      botTrades: [botTrade],
      siteBalance: new Decimal(1000),
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });

    await handler.handle(
      makeTradeStartedMessage({
        botId: "bot-1",
        username: "TraderOne",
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
    );

    expect(setup.mocks.gameSessionManager.sendStateUpdate).toHaveBeenCalledWith(
      "bot-1",
      { currentBotTradeId: 321 },
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        tradeId: 321,
        robloxUsername: "TraderOne",
        botItemsAdded: false,
      }),
    );
    expect(setup.mocks.gameSessionManager.addItemsToTrade).toHaveBeenCalledWith(
      "bot-1",
      [{ name: "Laser", quantity: 1, category: "Weapons" }],
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        tradeId: 321,
        botItemsAdded: true,
      }),
    );
    expect(tradeTimeoutService.startTradeTimeout).toHaveBeenCalledWith(
      321,
      "db-user-1",
      "bot-1",
      expect.any(Number),
      setup.mocks.gameSessionManager,
    );
    expect(setup.mocks.gameSessionManager.declineTrade).not.toHaveBeenCalled();
  });

  it("publishes the botTradeId early without setting in-memory trade when a guard fails", async () => {
    const setup = createHandlerContextMock();
    const tradeTimeoutService = {
      startTradeTimeout: vi.fn(),
    };
    const handler = new TradeStartedHandler(
      setup.ctx,
      tradeTimeoutService as never,
    );
    const botTrade = makeBotTrade({
      id: 321,
      status: BotTradeStatus.IN_PROGRESS,
      items: [
        makeBotTradeItem({
          name: "Seer",
          quantity: 2,
          role: TradeRole.USER,
          buyPrice: "10",
          sellPrice: "12",
        }),
      ],
    });
    const userTrade = makeUserTrade({
      botTrades: [botTrade],
      siteBalance: new Decimal(1000),
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);

    const message = makeTradeStartedMessage({
      botId: "bot-1",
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
    });

    await expect(handler.handle(message)).rejects.toThrow(
      "User missing 1 required item(s) for trade on bot bot-1",
    );

    expect(setup.mocks.gameSessionManager.sendStateUpdate).toHaveBeenCalledWith(
      "bot-1",
      { currentBotTradeId: 321 },
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.declineTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.anything(),
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      userTrade.id,
      expect.anything(),
    );
    expect(tradeTimeoutService.startTradeTimeout).not.toHaveBeenCalled();
  });

  it("rejects when no active user trade exists for the username", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeStartedHandler(setup.ctx, {
      startTradeTimeout: vi.fn(),
    } as never);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(null);

    await expect(handler.handle(makeTradeStartedMessage())).rejects.toThrow(
      "No active trade found for user TraderOne",
    );

    expect(setup.mocks.gameSessionManager.declineTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
  });

  it("does not publish botTradeId when execution order mismatch is detected", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeStartedHandler(setup.ctx, {
      startTradeTimeout: vi.fn(),
    } as never);
    const currentBotTrade = makeBotTrade({
      id: 321,
      botId: "bot-1",
      executionOrder: 2,
      status: BotTradeStatus.IN_PROGRESS,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
      ],
    });
    const nextBotTrade = makeBotTrade({
      id: 654,
      botId: "bot-2",
      executionOrder: 1,
      status: BotTradeStatus.IN_PROGRESS,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
      ],
    });
    const userTrade = makeUserTrade({
      botTrades: [currentBotTrade, nextBotTrade],
      siteBalance: new Decimal(1000),
    });

    setup.mocks.botService.database.getBotById.mockImplementation(async (id) =>
      id === "bot-1"
        ? { id: "bot-1", name: "BotOne" }
        : id === "bot-2"
          ? { id: "bot-2", name: "BotTwo" }
          : null,
    );
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);

    await expect(
      handler.handle(
        makeTradeStartedMessage({
          botId: "bot-1",
          userId: "1001",
          username: "TraderOne",
        }),
      ),
    ).rejects.toThrow("Execution order mismatch for bot bot-1");

    expect(
      setup.mocks.gameSessionManager.sendStateUpdate,
    ).not.toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.declineTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.anything(),
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
    expect(setup.mocks.socialService.sendFriendRequest).toHaveBeenCalledWith(
      "bot-2",
      "1001",
    );
  });

  it("rejects when bot inventory cannot be verified", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeStartedHandler(setup.ctx, {
      startTradeTimeout: vi.fn(),
    } as never);
    const botTrade = makeBotTrade({
      id: 321,
      status: BotTradeStatus.IN_PROGRESS,
      items: [
        makeBotTradeItem({
          name: "Seer",
          quantity: 1,
          role: TradeRole.USER,
        }),
        makeBotTradeItem({
          name: "Laser",
          quantity: 1,
          role: TradeRole.APP,
        }),
      ],
    });
    const userTrade = makeUserTrade({
      botTrades: [botTrade],
      siteBalance: new Decimal(1000),
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);
    setup.mocks.gameSessionManager.getUserInventory.mockResolvedValue({
      success: false,
      error: "inventory unavailable",
    });

    await expect(
      handler.handle(
        makeTradeStartedMessage({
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
        }),
      ),
    ).rejects.toThrow(
      "Bot inventory unavailable for trade validation on bot bot-1",
    );

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      userTrade.id,
      TradeCancelReason.BOT_INVENTORY_UNAVAILABLE,
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
  });

  it("publishes botTradeId before a slow live bot inventory check resolves", async () => {
    const setup = createHandlerContextMock();
    const tradeTimeoutService = {
      startTradeTimeout: vi.fn(),
    };
    const handler = new TradeStartedHandler(
      setup.ctx,
      tradeTimeoutService as never,
    );
    const gate = deferred<void>();
    const botTrade = makeBotTrade({
      id: 321,
      status: BotTradeStatus.IN_PROGRESS,
      items: [
        makeBotTradeItem({
          name: "Seer",
          quantity: 1,
          role: TradeRole.USER,
        }),
        makeBotTradeItem({
          name: "Laser",
          quantity: 1,
          role: TradeRole.APP,
        }),
      ],
    });
    const userTrade = makeUserTrade({
      botTrades: [botTrade],
      siteBalance: new Decimal(1000),
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);
    setup.mocks.gameSessionManager.getUserInventory.mockImplementation(
      async () => {
        await gate.promise;
        return {
          success: true,
          data: {
            items: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
          },
        };
      },
    );

    const handlePromise = handler.handle(
      makeTradeStartedMessage({
        botId: "bot-1",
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
      }),
    );

    await flushPromises();

    expect(setup.mocks.gameSessionManager.sendStateUpdate).toHaveBeenCalledWith(
      "bot-1",
      { currentBotTradeId: 321 },
    );
    expect(setup.mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();

    gate.resolve();
    await handlePromise;

    expect(setup.mocks.gameSessionManager.setBotTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        tradeId: 321,
        robloxUsername: "TraderOne",
      }),
    );
  });

  it("silently clears stale trade state before initializing the next trade", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeStartedHandler(setup.ctx, {
      startTradeTimeout: vi.fn(),
    } as never);
    const botTrade = makeBotTrade({
      id: 321,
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
    const userTrade = makeUserTrade({
      botTrades: [botTrade],
      siteBalance: new Decimal(1000),
    });
    const staleTrade = makeTradeState({
      tradeId: 999,
      robloxUsername: "OldTrader",
      robloxUserId: "2002",
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.tradeService.getUserTrade.mockResolvedValue(userTrade);
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: staleTrade,
    });

    await handler.handle(
      makeTradeStartedMessage({
        botId: "bot-1",
        username: "TraderOne",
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
    );

    expect(setup.mocks.gameSessionManager.updateBotState).toHaveBeenCalledWith(
      "bot-1",
      { currentTrade: null },
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.setBotTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        tradeId: 321,
        robloxUsername: "TraderOne",
      }),
    );
  });
});
