import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  makeBotTrade,
  makeBotTradeItem,
  makeQuantities,
  makeTradeCancelledMessage,
  makeTradeState,
  mockBotInventoryQuantities,
} from "../../../../../test/test-helpers";
import { TradeCancelledHandler } from "../../../handlers/trade/trade-cancelled.handler";

type ArrangeOptions = {
  tradeState?: ReturnType<typeof makeTradeState> | null;
  botTrade?: ReturnType<typeof makeBotTrade> | null;
  quantities?: Record<string, number>;
  spyRecoveryHelpers?: boolean;
};

function arrangeCancelled(opts: ArrangeOptions = {}) {
  const setup = createHandlerContextMock();
  const blockQueue = { addDelayedBlock: vi.fn() };
  const timeoutService = { cancelTradeTimeout: vi.fn() };
  const handler = new TradeCancelledHandler(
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

  if (opts.tradeState !== undefined) {
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: opts.tradeState,
    });
  }

  if (opts.botTrade !== undefined) {
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(opts.botTrade);
  }

  if (opts.quantities !== undefined) {
    mockBotInventoryQuantities(setup.mocks.gameSessionManager, opts.quantities);
  }

  return { setup, handler, blockQueue, timeoutService };
}

describe("TradeCancelledHandler", () => {
  it("recovers cancellation as completion when bot inventory shows full settlement", async () => {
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
    // Bot started with 1 Laser, 0 Seer. After trade: 0 Laser, 1 Seer.
    const { setup, handler, blockQueue, timeoutService } = arrangeCancelled({
      tradeState,
      botTrade,
      quantities: makeQuantities([
        { name: "Seer", category: "Weapons", quantity: 1 },
        { name: "Laser", category: "Weapons", quantity: 0 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(timeoutService.cancelTradeTimeout).toHaveBeenCalledWith(123);
    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      123,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
    expect(blockQueue.addDelayedBlock).toHaveBeenCalledWith(1001, "bot-1");
    expect(setup.mocks.gameSessionManager.clearBotTrade).toHaveBeenCalledWith(
      "bot-1",
      123,
    );
  });

  it("keeps cancellation path when no settlement signals exist", async () => {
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
    const botTrade = makeBotTrade({ id: 123 });
    // Quantities unchanged: bot still has 1 Laser, 0 Seer (no items moved)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade,
      quantities: makeQuantities([
        { name: "Seer", category: "Weapons", quantity: 0 },
        { name: "Laser", category: "Weapons", quantity: 1 },
      ]),
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
  });

  it("alerts on partial settlement signals while keeping the cancellation path", async () => {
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
    const botTrade = makeBotTrade({ id: 123 });
    // Bot received Seer (gained) but did NOT lose Laser — partial settlement
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade,
      quantities: makeQuantities([
        { name: "Seer", category: "Weapons", quantity: 1 },
        { name: "Laser", category: "Weapons", quantity: 1 },
      ]),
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

  it("handles bot with duplicate items — gives only part of stack", async () => {
    // Bot starts with 3 Snowstorms, should give 1 to user
    const tradeState = makeTradeState({
      tradeId: 200,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [],
      expectedBotItems: [
        { name: "Snowstorm", quantity: 1, category: "Weapons" },
      ],
      userItems: [],
      botItems: [{ name: "Snowstorm", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [],
        botInventory: [
          { inGameName: "Snowstorm", quantity: 3, type: "Weapons" },
        ],
      },
    });
    // Bot now has 2 Snowstorms (lost 1 from stack of 3)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 200 }),
      quantities: makeQuantities([
        { name: "Snowstorm", category: "Weapons", quantity: 2 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 200 }));

    // Should detect settlement — bot quantity decreased by 1 as expected
    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      200,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
  });

  it("handles sell-only trade (expectedBotItems empty, expectedUserItems present)", async () => {
    // User sells items to bot (bot receives, gives nothing)
    const tradeState = makeTradeState({
      tradeId: 300,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
      expectedBotItems: [],
      userItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
      botItems: [],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 2, type: "Weapons" }],
        botInventory: [{ inGameName: "Seer", quantity: 0, type: "Weapons" }],
      },
    });
    // Bot now has 2 Seers (gained from user)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 300 }),
      quantities: makeQuantities([
        { name: "Seer", category: "Weapons", quantity: 2 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 300 }));

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      300,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
  });

  it("handles buy-only trade (expectedUserItems empty, expectedBotItems present)", async () => {
    // User buys items from bot (bot gives, receives nothing)
    const tradeState = makeTradeState({
      tradeId: 400,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [],
      expectedBotItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      userItems: [],
      botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    // Bot lost Laser (0 remaining)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 400 }),
      quantities: makeQuantities([
        { name: "Laser", category: "Weapons", quantity: 0 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 400 }));

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      400,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
  });

  it("returns verification_failed when targeted lookup fails", async () => {
    const tradeState = makeTradeState({
      tradeId: 500,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      expectedBotItems: [],
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      botItems: [],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const botTrade = makeBotTrade({ id: 500 });
    const { setup, handler } = arrangeCancelled({ tradeState, botTrade });

    // Lookup fails
    setup.mocks.gameSessionManager.getBotInventoryQuantities.mockResolvedValue({
      success: false,
      error: "WebSocket timeout",
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 500 }));

    // Should cancel, not complete (fail closed)
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    // Should send Discord notification (has observed trade offers)
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalled();
  });

  it("returns verification_failed when targeted lookup throws", async () => {
    const tradeState = makeTradeState({
      tradeId: 501,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      expectedBotItems: [],
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      botItems: [],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const botTrade = makeBotTrade({ id: 501 });
    const { setup, handler } = arrangeCancelled({ tradeState, botTrade });

    setup.mocks.gameSessionManager.getBotInventoryQuantities.mockRejectedValue(
      new Error("Connection lost"),
    );

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 501 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
  });

  it("returns clean_cancel when no expected items exist", async () => {
    const tradeState = makeTradeState({
      tradeId: 600,
      expectedItems: [],
      expectedBotItems: [],
      userItems: [],
      botItems: [],
      gameData: {
        userInventory: [],
        botInventory: [{ inGameName: "Laser", quantity: 1, type: "Weapons" }],
      },
    });
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 600 }),
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 600 }));

    // Should cancel — no items expected, no lookup needed
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalled();
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    // Should NOT have called getBotInventoryQuantities
    expect(
      setup.mocks.gameSessionManager.getBotInventoryQuantities,
    ).not.toHaveBeenCalled();
  });

  it("returns skipped_no_bot_snapshot when initial bot inventory is missing", async () => {
    const tradeState = makeTradeState({
      tradeId: 700,
      expectedItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 1, type: "Weapons" }],
        botInventory: [],
      },
    });
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 700 }),
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 700 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalled();
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
  });

  it("detects both directions: user->bot gained AND bot->user lost", async () => {
    // Two-way trade: user gives 2 Seer, bot gives 1 Laser
    const tradeState = makeTradeState({
      tradeId: 800,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
      expectedBotItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      userItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
      botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [{ inGameName: "Seer", quantity: 5, type: "Weapons" }],
        botInventory: [
          { inGameName: "Seer", quantity: 1, type: "Weapons" },
          { inGameName: "Laser", quantity: 3, type: "Weapons" },
        ],
      },
    });
    // Bot gained 2 Seer (1->3) and lost 1 Laser (3->2)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 800 }),
      quantities: makeQuantities([
        { name: "Seer", category: "Weapons", quantity: 3 },
        { name: "Laser", category: "Weapons", quantity: 2 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 800 }));

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      800,
      "bot-1",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
  });

  it("distinguishes items by name+category (Snowstorm:Knife vs Snowstorm:Pets)", async () => {
    // Bot should give 1 Snowstorm:Weapons (knife). Bot also has Snowstorm:Pet.
    const tradeState = makeTradeState({
      tradeId: 900,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [],
      expectedBotItems: [
        { name: "Snowstorm", quantity: 1, category: "Weapons" },
      ],
      userItems: [],
      botItems: [{ name: "Snowstorm", quantity: 1, category: "Weapons" }],
      gameData: {
        userInventory: [],
        botInventory: [
          { inGameName: "Snowstorm", quantity: 2, type: "Weapons" },
          { inGameName: "Snowstorm", quantity: 1, type: "Pet" },
        ],
      },
    });
    // Bot lost 1 Snowstorm:Weapons (2->1), Pet unchanged
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 900 }),
      quantities: makeQuantities([
        { name: "Snowstorm", category: "Weapons", quantity: 1 },
      ]),
      spyRecoveryHelpers: true,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 900 }));

    expect(setup.mocks.tradeService.completeBotTrade).toHaveBeenCalledWith(
      900,
      "bot-1",
    );
  });

  it("recovers cancellation without in-memory state using message botTradeId", async () => {
    const botTrade = makeBotTrade({
      id: 123,
      status: BotTradeStatus.IN_PROGRESS,
    });
    const { setup, handler } = arrangeCancelled({
      tradeState: null,
      botTrade,
    });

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
    const recoveredTrade = makeBotTrade({
      id: 999,
      status: BotTradeStatus.IN_PROGRESS,
    });
    const { setup, handler } = arrangeCancelled({
      tradeState: makeTradeState({ tradeId: 123 }),
      botTrade: recoveredTrade,
    });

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
    const botTrade = makeBotTrade({
      id: 123,
      status: BotTradeStatus.COMPLETED,
    });
    const { setup, blockQueue, handler } = arrangeCancelled({
      tradeState: null,
      botTrade,
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 123 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
    expect(blockQueue.addDelayedBlock).toHaveBeenCalledWith(1001, "bot-1");
  });

  it("partial movement on bot side — some items moved, others did not", async () => {
    // Bot should give 1 Laser AND 1 Pumpking, but only Laser moved
    const tradeState = makeTradeState({
      tradeId: 1000,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [],
      expectedBotItems: [
        { name: "Laser", quantity: 1, category: "Weapons" },
        { name: "Pumpking", quantity: 1, category: "Weapons" },
      ],
      userItems: [],
      botItems: [
        { name: "Laser", quantity: 1, category: "Weapons" },
        { name: "Pumpking", quantity: 1, category: "Weapons" },
      ],
      gameData: {
        userInventory: [],
        botInventory: [
          { inGameName: "Laser", quantity: 1, type: "Weapons" },
          { inGameName: "Pumpking", quantity: 1, type: "Weapons" },
        ],
      },
    });
    // Laser moved (1->0), Pumpking did NOT move (1->1)
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 1000 }),
      quantities: makeQuantities([
        { name: "Laser", category: "Weapons", quantity: 0 },
        { name: "Pumpking", category: "Weapons", quantity: 1 },
      ]),
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 1000 }));

    // Should be partial settlement, NOT completion
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalled();
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    // Should alert about the partial signals
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalled();
  });

  it("partial movement within a single stack — 1 of 2 expected copies moved", async () => {
    // Bot should give 2x Snowstorm, but only 1 actually moved
    const tradeState = makeTradeState({
      tradeId: 1000,
      robloxUserId: "1001",
      robloxUsername: "TraderOne",
      expectedItems: [],
      expectedBotItems: [{ name: "Snowstorm", quantity: 2, category: "Knife" }],
      userItems: [],
      botItems: [{ name: "Snowstorm", quantity: 2, category: "Knife" }],
      gameData: {
        userInventory: [],
        botInventory: [{ inGameName: "Snowstorm", quantity: 3, type: "Knife" }],
      },
    });
    // Bot had 3, now has 2 — only 1 of 2 expected moved
    const { setup, handler } = arrangeCancelled({
      tradeState,
      botTrade: makeBotTrade({ id: 1000 }),
      quantities: makeQuantities([
        { name: "Snowstorm", category: "Knife", quantity: 2 },
      ]),
    });

    await handler.handle(makeTradeCancelledMessage({ botTradeId: 1000 }));

    // 1 of 2 moved = partial, not clean cancel
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalled();
    expect(setup.mocks.tradeService.completeBotTrade).not.toHaveBeenCalled();
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalled();
  });
});
