import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  deferred,
  flushPromises,
  makeBotTrade,
  makeBotTradeItem,
  makeTradeCompletedMessage,
  makeTradeState,
  mockBotInventoryQuantities,
} from "../../../../../test/test-helpers";
import { TradeCompletedHandler } from "../../../handlers/trade/trade-completed.handler";

type ArrangeOptions = {
  spyRecoveryHelpers?: boolean;
};

function arrangeCompleted(opts: ArrangeOptions = {}) {
  const setup = createHandlerContextMock();
  const blockQueue = { addDelayedBlock: vi.fn() };
  const timeoutService = { cancelTradeTimeout: vi.fn() };
  const handler = new TradeCompletedHandler(
    setup.ctx,
    blockQueue as never,
    timeoutService as never,
  );

  if (opts.spyRecoveryHelpers) {
    vi.spyOn(handler, "fetchAndUpdateUserInventory").mockResolvedValue(
      undefined,
    );
    // biome-ignore lint/suspicious/noExplicitAny: protected method on base handler
    vi.spyOn(handler as any, "informIfMoreTrades").mockResolvedValue(undefined);
  }

  return { setup, handler, blockQueue, timeoutService };
}

describe("TradeCompletedHandler", () => {
  it("completes the active trade when botTradeId matches in-memory state", async () => {
    const currentTrade = makeTradeState({ tradeId: 123 });
    const botTrade = makeBotTrade({ id: 123 });
    const { setup, handler, timeoutService } = arrangeCompleted({
      spyRecoveryHelpers: true,
    });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Seer:Weapons": 1,
    });

    await handler.handle(
      makeTradeCompletedMessage({ botTradeId: 123, userId: "1001" }),
    );

    expect(timeoutService.cancelTradeTimeout).toHaveBeenCalledWith(123);
    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      123,
      "bot-1",
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      123,
    );
  });

  it("waits for DB completion before informing the user about follow-up trades", async () => {
    const completeGate = deferred<void>();
    const currentTrade = makeTradeState({ tradeId: 123 });
    const botTrade = makeBotTrade({ id: 123 });
    const { setup, handler } = arrangeCompleted();
    const informSpy = vi
      // biome-ignore lint/suspicious/noExplicitAny: protected method on base handler
      .spyOn(handler as any, "informIfMoreTrades")
      .mockResolvedValue(undefined);
    vi.spyOn(handler, "fetchAndUpdateUserInventory").mockResolvedValue(
      undefined,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Seer:Weapons": 1,
    });
    setup.mocks.tradeService.completeBotTrade.mockImplementation(async () => {
      await completeGate.promise;
      return { success: true };
    });

    const handlePromise = handler.handle(
      makeTradeCompletedMessage({ botTradeId: 123, userId: "1001" }),
    );

    await flushPromises();
    expect(informSpy).not.toHaveBeenCalled();

    completeGate.resolve();
    await handlePromise;

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      123,
      "bot-1",
    );
    expect(informSpy).toHaveBeenCalledWith(
      expect.objectContaining({ tradeId: 123 }),
      "bot-1",
    );
  });

  it("recovers a single verified candidate trade by userId and items", async () => {
    const candidate = makeBotTrade({
      id: 456,
      status: BotTradeStatus.CANCELLED,
      items: [makeBotTradeItem({ name: "Seer", quantity: 1 })],
    });
    const message = makeTradeCompletedMessage({
      botTradeId: undefined,
      userId: "1001",
      tradeItems: {
        userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
        botItems: [],
      },
    });
    const { setup, handler } = arrangeCompleted({ spyRecoveryHelpers: true });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradesByUser.mockResolvedValue([candidate]);
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Seer:Weapons": 1,
    });

    await handler.handle(message);

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      456,
      "bot-1",
    );
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("Trade Completion Recovery"),
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      456,
    );
  });

  it("recovers the trade directly from botTradeId when in-memory state is missing", async () => {
    const candidate = makeBotTrade({
      id: 456,
      status: BotTradeStatus.IN_PROGRESS,
    });
    const { setup, handler } = arrangeCompleted({ spyRecoveryHelpers: true });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(candidate);
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Seer:Weapons": 1,
    });

    await handler.handle(
      makeTradeCompletedMessage({ botTradeId: 456, userId: "1001" }),
    );

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      456,
      "bot-1",
    );
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("Trade Completion Recovery (botTradeId)"),
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      456,
    );
  });

  it("skips an already completed recovered trade", async () => {
    const completedTrade = makeBotTrade({
      id: 456,
      status: BotTradeStatus.COMPLETED,
    });
    const { setup, handler } = arrangeCompleted();

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(completedTrade);

    await handler.handle(
      makeTradeCompletedMessage({ botTradeId: 456, userId: "1001" }),
    );

    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("Trade Already Completed (no-op)"),
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      456,
    );
  });

  it("alerts and throws when recovery is ambiguous", async () => {
    const matchingItems = [
      makeBotTradeItem({ name: "Seer", quantity: 1 }),
      makeBotTradeItem({
        name: "Laser",
        quantity: 1,
        role: TradeRole.APP,
      }),
    ];
    const message = makeTradeCompletedMessage({
      botTradeId: undefined,
      userId: "1001",
      tradeItems: {
        userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
        botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      },
    });
    const { setup, handler } = arrangeCompleted();

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradesByUser.mockResolvedValue([
      makeBotTrade({ id: 456, items: matchingItems }),
      makeBotTrade({ id: 789, items: matchingItems }),
    ]);

    await expect(handler.handle(message)).rejects.toThrow(
      "trade_completed with no matching DB record",
    );

    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("CRITICAL: Untracked Trade Completion"),
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
  });

  it("alerts and throws when botTradeId resolves to a different user", async () => {
    const candidate = makeBotTrade({
      id: 456,
      robloxUserId: "9999",
      robloxUsername: "OtherTrader",
    });
    const { setup, handler } = arrangeCompleted();

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(candidate);

    await expect(
      handler.handle(
        makeTradeCompletedMessage({
          botTradeId: 456,
          userId: "1001",
          tradeItems: undefined,
        }),
      ),
    ).rejects.toThrow("trade_completed with no matching DB record");

    expect(setup.mocks.tradeService.getBotTradeById).toHaveBeenCalledWith(456);
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("CRITICAL: Untracked Trade Completion"),
      expect.anything(),
    );
  });

  it("recovers the older trade when the completion snapshot user conflicts with the active trade", async () => {
    const activeTrade = makeTradeState({
      tradeId: 2769052,
      robloxUserId: "3425473937",
      robloxUsername: "wPhO2n1x",
      gameData: {
        userInventory: [],
        botInventory: [],
      },
    });
    const recoveredTrade = makeBotTrade({
      id: 2769139,
      tradeId: "trade-old",
      robloxUserId: "2054102683",
      robloxUsername: "bacemxd1621",
      items: [
        makeBotTradeItem({
          name: "Icewing",
          quantity: 4,
          role: TradeRole.USER,
        }),
      ],
    });
    const { setup, handler } = arrangeCompleted({ spyRecoveryHelpers: true });

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: activeTrade,
    });
    setup.mocks.tradeService.getBotTradesByUser.mockResolvedValue([
      recoveredTrade,
    ]);
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(
      makeBotTrade({
        id: 2769052,
        robloxUserId: "3425473937",
        robloxUsername: "wPhO2n1x",
        items: [
          makeBotTradeItem({
            name: "Latte_K_2023",
            role: TradeRole.APP,
            category: "Weapons",
          }),
        ],
      }),
    );
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Icewing:Weapons": 4,
    });

    await handler.handle(
      makeTradeCompletedMessage({
        botTradeId: 2769052,
        userId: "2054102683",
        receivedItems: [{ name: "Icewing", quantity: 4, category: "Weapons" }],
        tradeItems: {
          userItems: [{ name: "Icewing", quantity: 4, category: "Weapons" }],
          botItems: [],
        },
      }),
    );

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      2769139,
      "bot-1",
    );
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      2769139,
    );
  });

  it("blocks suspicious completion when expected inventory movement is missing", async () => {
    const tradeState = makeTradeState({
      tradeId: 123,
      gameData: {
        userInventory: [],
        botInventory: [
          {
            inGameName: "Latte_K_2023",
            quantity: 1,
            type: "Weapons",
          },
        ],
      },
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({
          name: "Latte_K_2023",
          quantity: 1,
          role: TradeRole.APP,
        }),
      ],
    });
    const { setup, handler } = arrangeCompleted();
    vi.spyOn(handler, "fetchAndUpdateUserInventory").mockResolvedValue(
      undefined,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, {
      "Latte_K_2023:Weapons": 1,
    });

    await expect(
      handler.handle(
        makeTradeCompletedMessage({
          botTradeId: 123,
          userId: "1001",
          tradeItems: {
            userItems: [],
            botItems: [],
          },
        }),
      ),
    ).rejects.toThrow("Trade completion verification failed");

    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalledWith(
      expect.stringContaining("Suspicious Trade Completion Blocked"),
      expect.anything(),
    );
  });
});
