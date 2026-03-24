import { describe, expect, it, vi } from "vitest";
import { flushPromises, makeTradeState } from "../../../test/test-helpers";
import { GameSessionManagerService } from "../game-session-manager.service";

describe("GameSessionManagerService", () => {
  it("clears the active trade when no expected trade id is provided", async () => {
    const wsManager = {
      sendMessage: vi.fn().mockResolvedValue(undefined),
    };
    const service = new GameSessionManagerService(
      wsManager as never,
      {} as never,
      { setGameSessionManager: vi.fn() } as never,
    );

    service.createBotState("bot-1");
    service.setBotTrade("bot-1", makeTradeState({ tradeId: 123 }));
    await flushPromises();

    wsManager.sendMessage.mockClear();

    service.clearBotTrade("bot-1");
    await flushPromises();

    expect(service.getBotState("bot-1")?.currentTrade).toBeNull();
    expect(wsManager.sendMessage).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        type: "bot_state_update",
        currentBotTradeId: null,
      }),
    );
  });

  it("only clears the active trade when the expected trade id matches", async () => {
    const wsManager = {
      sendMessage: vi.fn().mockResolvedValue(undefined),
    };
    const service = new GameSessionManagerService(
      wsManager as never,
      {} as never,
      { setGameSessionManager: vi.fn() } as never,
    );

    service.createBotState("bot-1");
    service.setBotTrade("bot-1", makeTradeState({ tradeId: 123 }));
    await flushPromises();

    wsManager.sendMessage.mockClear();

    service.clearBotTrade("bot-1", 999);
    await flushPromises();

    expect(service.getBotState("bot-1")?.currentTrade?.tradeId).toBe(123);
    expect(wsManager.sendMessage).not.toHaveBeenCalled();

    service.clearBotTrade("bot-1", 123);
    await flushPromises();

    expect(service.getBotState("bot-1")?.currentTrade).toBeNull();
    expect(wsManager.sendMessage).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        type: "bot_state_update",
        currentBotTradeId: null,
      }),
    );
  });
});
