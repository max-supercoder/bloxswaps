import {
  BotTradeStatus,
  TradeCancelReason,
  TradeRole,
} from "@bloxswaps/database";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  makeBotTrade,
  makeBotTradeItem,
  makeTradeCancelledMessage,
  makeTradeState,
} from "../../../../../test/test-helpers";
import { TradeCancelledHandler } from "../../../handlers/trade/trade-cancelled.handler";

describe("TradeCancelledHandler", () => {
  it("recovers cancellation as completion when inventories show full settlement", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      addDelayedBlock: vi.fn(),
    };
    const tradeTimeoutService = {
      cancelTradeTimeout: vi.fn(),
    };
    const handler = new TradeCancelledHandler(
      setup.ctx,
      robloxBlockQueueService as never,
      tradeTimeoutService as never,
    );
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      expectedBotItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
        makeBotTradeItem({ name: "Laser", quantity: 1, role: TradeRole.APP }),
      ],
    });

    vi.spyOn(handler, "fetchAndUpdateUserInventory").mockResolvedValue(
      undefined,
    );
    vi.spyOn(handler as any, "informIfMoreTrades").mockResolvedValue(undefined);

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getUserInventory
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        },
      });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(tradeTimeoutService.cancelTradeTimeout).toHaveBeenCalledWith(123);
    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      123,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
    expect(robloxBlockQueueService.addDelayedBlock).toHaveBeenCalledWith(
      1001,
      "bot-1",
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      123,
    );
  });

  it("keeps cancellation on the cancel path when no settlement signals exist", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeCancelledHandler(
      setup.ctx,
      { addDelayedBlock: vi.fn() } as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const tradeState = makeTradeState({
      tradeId: 123,
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      expectedBotItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      userItems: [],
      botItems: [],
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
        makeBotTradeItem({ name: "Laser", quantity: 1, role: TradeRole.APP }),
      ],
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getUserInventory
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

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
  });

  it("alerts on partial settlement signals while keeping the cancellation path", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeCancelledHandler(
      setup.ctx,
      { addDelayedBlock: vi.fn() } as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      expectedBotItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
        makeBotTradeItem({ name: "Laser", quantity: 1, role: TradeRole.APP }),
      ],
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getUserInventory
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          items: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
        },
      });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalled();
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
  });

  it("suppresses verification-failed alerts for the expected player-left blind spot", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeCancelledHandler(
      setup.ctx,
      { addDelayedBlock: vi.fn() } as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      cancellationReason: TradeCancelReason.PLAYER_LEFT,
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
        makeBotTradeItem({ name: "Laser", quantity: 1, role: TradeRole.APP }),
      ],
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getUserInventory
      .mockResolvedValueOnce({
        success: false,
        error: "Player not found by username: TraderOne",
      })
      .mockResolvedValueOnce({
        success: false,
        error: "Bot inventory unavailable",
      });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      TradeCancelReason.PLAYER_LEFT,
    );
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).not.toHaveBeenCalled();
  });

  it("recovers cancellation without in-memory state using message botTradeId", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeCancelledHandler(
      setup.ctx,
      { addDelayedBlock: vi.fn() } as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const botTrade = makeBotTrade({
      id: 123,
      status: BotTradeStatus.IN_PROGRESS,
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.sendUserMessage).toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      123,
    );
  });

  it("prefers the message botTradeId when the in-memory trade is different", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeCancelledHandler(
      setup.ctx,
      { addDelayedBlock: vi.fn() } as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const recoveredTrade = makeBotTrade({
      id: 999,
      status: BotTradeStatus.IN_PROGRESS,
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(recoveredTrade);

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 999 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      recoveredTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      999,
    );
  });

  it("ignores a recovered cancellation for an already completed trade", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      addDelayedBlock: vi.fn(),
    };
    const handler = new TradeCancelledHandler(
      setup.ctx,
      robloxBlockQueueService as never,
      { cancelTradeTimeout: vi.fn() } as never,
    );
    const botTrade = makeBotTrade({
      id: 123,
      status: BotTradeStatus.COMPLETED,
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
    expect(robloxBlockQueueService.addDelayedBlock).toHaveBeenCalledWith(
      1001,
      "bot-1",
    );
  });
});
