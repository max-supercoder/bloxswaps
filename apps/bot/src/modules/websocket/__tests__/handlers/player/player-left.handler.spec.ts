import { BotTradeStatus, TradeCancelReason } from "@bloxswaps/database";
import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  makePlayerLeftMessage,
  makeTradeState,
} from "../../../../../test/test-helpers";
import { PlayerLeftHandler } from "../../../handlers/player/player-left.handler";

describe("PlayerLeftHandler", () => {
  it("marks the active trade and sends cancel_trade when the trading user leaves", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      clearDelayedBlock: vi.fn(),
    };
    const handler = new PlayerLeftHandler(
      setup.ctx,
      robloxBlockQueueService as never,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123, robloxUserId: "1001" }),
    });

    await handler.handle(makePlayerLeftMessage({ playerId: 1001 }));

    expect(robloxBlockQueueService.clearDelayedBlock).toHaveBeenCalledWith(
      1001,
      "bot-1",
    );
    expect(setup.mocks.gameSessionManager.updateBotState).toHaveBeenCalledWith(
      "bot-1",
      {
        currentTrade: expect.objectContaining({
          tradeId: 123,
          cancellationReason: TradeCancelReason.PLAYER_LEFT,
        }),
      },
    );
    expect(setup.mocks.gameSessionManager.sendBotAction).toHaveBeenCalledWith(
      "bot-1",
      "cancel_trade",
    );
  });

  it("does nothing trade-specific when a different player leaves", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      clearDelayedBlock: vi.fn(),
    };
    const handler = new PlayerLeftHandler(
      setup.ctx,
      robloxBlockQueueService as never,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123, robloxUserId: "1001" }),
    });

    await handler.handle(makePlayerLeftMessage({ playerId: 9999 }));

    expect(
      setup.mocks.gameSessionManager.updateBotState,
    ).not.toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.sendBotAction).not.toHaveBeenCalled();
  });

  it("cancels the trade when a player with a pending bot trade leaves the lobby", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      clearDelayedBlock: vi.fn(),
    };
    const handler = new PlayerLeftHandler(
      setup.ctx,
      robloxBlockQueueService as never,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue(undefined);
    setup.mocks.tradeService.getUserTrade.mockResolvedValue({
      id: "trade-1",
      botTrades: [{ botId: "bot-1", status: BotTradeStatus.IN_PROGRESS }],
    });

    await handler.handle(makePlayerLeftMessage({ playerId: 1001 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      "trade-1",
      TradeCancelReason.PLAYER_LEFT,
    );
    expect(setup.mocks.gameSessionManager.sendBotAction).not.toHaveBeenCalled();
  });

  it("does not cancel when the player already completed this bot's trade", async () => {
    const setup = createHandlerContextMock();
    const robloxBlockQueueService = {
      clearDelayedBlock: vi.fn(),
    };
    const handler = new PlayerLeftHandler(
      setup.ctx,
      robloxBlockQueueService as never,
    );

    setup.mocks.gameSessionManager.getBotState.mockReturnValue(undefined);
    setup.mocks.tradeService.getUserTrade.mockResolvedValue({
      id: "trade-1",
      botTrades: [{ botId: "bot-1", status: BotTradeStatus.COMPLETED }],
    });

    await handler.handle(makePlayerLeftMessage({ playerId: 1001 }));

    expect(setup.mocks.tradeService.cancelEntireTrade).not.toHaveBeenCalled();
  });
});
