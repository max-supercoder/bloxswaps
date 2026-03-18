import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeTradeState } from "../../../test/test-helpers";
import { WebSocketGateway } from "../websocket.gateway";

const { sendDiscordNotification } = vi.hoisted(() => ({
  sendDiscordNotification: vi.fn(),
}));

vi.mock("../../../common/utils/discord-notification", () => ({
  sendDiscordNotification,
}));

describe("WebSocketGateway", () => {
  const gameSessionManager = {
    getBotState: vi.fn(),
    declineTrade: vi.fn().mockResolvedValue(undefined),
    clearBotTrade: vi.fn(),
    formatTradeHistory: vi.fn().mockReturnValue("history"),
    recordTradeEvent: vi.fn(),
    updateBotState: vi.fn(),
  };

  const gateway = new WebSocketGateway(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    gameSessionManager as never,
    {} as never,
  );

  beforeEach(() => {
    gameSessionManager.getBotState.mockReset();
    gameSessionManager.declineTrade.mockClear();
    gameSessionManager.clearBotTrade.mockClear();
    gameSessionManager.formatTradeHistory.mockClear();
    sendDiscordNotification.mockClear();
  });

  it("does not cancel the live trade for a trade_started validation failure without botTradeId", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
      "trade_started",
      "bad payload",
      {
        type: "trade_started",
        botId: "bot-1",
        userId: "1001",
        username: "TraderOne",
      },
      "details",
    );

    expect(gameSessionManager.declineTrade).not.toHaveBeenCalled();
    expect(gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
    expect(sendDiscordNotification).toHaveBeenCalledOnce();
  });

  it("declines and clears the active trade for a matching trade_accept_requested validation failure", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
      "trade_accept_requested",
      "bad payload",
      {
        type: "trade_accept_requested",
        botId: "bot-1",
        botTradeId: 123,
      },
      "details",
    );

    expect(gameSessionManager.declineTrade).toHaveBeenCalledWith("bot-1");
    expect(gameSessionManager.clearBotTrade).toHaveBeenCalledWith("bot-1", 123);
    expect(sendDiscordNotification).toHaveBeenCalledOnce();
  });

  it("does not touch the live trade for a mismatched trade_accept_requested validation failure", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
      "trade_accept_requested",
      "bad payload",
      {
        type: "trade_accept_requested",
        botId: "bot-1",
        botTradeId: 999,
      },
      "details",
    );

    expect(gameSessionManager.declineTrade).not.toHaveBeenCalled();
    expect(gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
    expect(sendDiscordNotification).toHaveBeenCalledOnce();
  });
});
