import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deferred,
  makeTradeIdTimeoutMessage,
  makeTradeStartedMessage,
  makeTradeState,
} from "../../../test/test-helpers";
import { WebSocketGateway } from "../websocket.gateway";

const { sendDiscordNotification } = vi.hoisted(() => ({
  sendDiscordNotification: vi.fn(),
}));

vi.mock("../../../common/utils/discord-notification", () => ({
  sendDiscordNotification,
}));

describe("WebSocketGateway", () => {
  const eventManager = {
    handleEvent: vi.fn().mockResolvedValue(true),
  };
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
    eventManager as never,
    {} as never,
    gameSessionManager as never,
    {} as never,
  );

  beforeEach(() => {
    eventManager.handleEvent.mockReset();
    eventManager.handleEvent.mockResolvedValue(true);
    gameSessionManager.getBotState.mockReset();
    gameSessionManager.declineTrade.mockClear();
    gameSessionManager.clearBotTrade.mockClear();
    gameSessionManager.formatTradeHistory.mockClear();
    gameSessionManager.recordTradeEvent.mockClear();
    sendDiscordNotification.mockClear();
  });

  it("does not cancel the live trade for a trade_started validation failure without botTradeId", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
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

  it("issues targeted decline for orphan trade_accept_requested with missing botTradeId but present userId", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
      "bot-1",
      "trade_accept_requested",
      "botTradeId: Required",
      {
        type: "trade_accept_requested",
        botId: "bot-1",
        userId: "9001",
      },
      "details",
    );

    expect(gameSessionManager.declineTrade).toHaveBeenCalledWith(
      "bot-1",
      "9001",
    );
    expect(gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
    expect(sendDiscordNotification).toHaveBeenCalledOnce();
  });

  it("does not decline for orphan trade_accept_requested when userId is also missing", () => {
    gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    gateway["handleCriticalValidationFailure"](
      "bot-1",
      "bot-1",
      "trade_accept_requested",
      "botTradeId: Required",
      {
        type: "trade_accept_requested",
        botId: "bot-1",
      },
      "details",
    );

    expect(gameSessionManager.declineTrade).not.toHaveBeenCalled();
    expect(gameSessionManager.clearBotTrade).not.toHaveBeenCalled();
    expect(sendDiscordNotification).toHaveBeenCalledOnce();
  });

  it("records raw recv trade events before earlier handler work finishes", async () => {
    const gate = deferred<void>();
    const listeners = new Map<string, (data: Buffer) => Promise<void>>();
    const ws = {
      id: "bot-1",
      readyState: 1,
      close: vi.fn(),
      on: vi.fn((event: string, handler: (data: Buffer) => Promise<void>) => {
        listeners.set(event, handler);
      }),
    };

    eventManager.handleEvent
      .mockImplementationOnce(async () => {
        await gate.promise;
        return true;
      })
      .mockResolvedValue(true);

    gateway["setupMessageHandling"](ws as never);

    const onMessage = listeners.get("message");
    expect(onMessage).toBeDefined();

    const firstMessage = onMessage!(
      Buffer.from(JSON.stringify(makeTradeStartedMessage({ botId: "bot-1" }))),
    );
    const secondMessage = onMessage!(
      Buffer.from(
        JSON.stringify(makeTradeIdTimeoutMessage({ botId: "bot-1" })),
      ),
    );

    expect(gameSessionManager.recordTradeEvent.mock.calls).toEqual([
      ["bot-1", "recv:trade_started", expect.any(Object)],
      ["bot-1", "recv:trade_id_timeout", undefined],
    ]);

    gate.resolve();
    await Promise.all([firstMessage, secondMessage]);
  });
});
