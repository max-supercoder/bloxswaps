import { describe, expect, it, vi } from "vitest";
import {
  deferred,
  flushPromises,
  makeOnConnectMessage,
  makePlayerLeftMessage,
  makeTradeAcceptMessage,
  makeTradeStartedMessage,
  makeWs,
} from "../../../test/test-helpers";
import { EventManagerService } from "../event-manager.service";

function createHandler() {
  return {
    eventName: "debug_log",
    validate: vi.fn().mockResolvedValue(true),
    handle: vi.fn().mockResolvedValue(undefined),
  };
}

function createEventManager() {
  const connectionHandler = createHandler();
  const tradeStartedHandler = createHandler();
  const tradeUpdatedHandler = createHandler();
  const tradeAcceptRequestedHandler = createHandler();
  const tradeCompletedHandler = createHandler();
  const tradeCancelledHandler = createHandler();
  const tradeIdTimeoutHandler = createHandler();
  const playerJoinedHandler = createHandler();
  const playerLeftHandler = createHandler();
  const updateItemDetailsHandler = createHandler();
  const disconnectModalHandler = createHandler();
  const debugLogHandler = createHandler();

  const service = new EventManagerService(
    connectionHandler as never,
    tradeStartedHandler as never,
    tradeUpdatedHandler as never,
    tradeAcceptRequestedHandler as never,
    tradeCompletedHandler as never,
    tradeCancelledHandler as never,
    tradeIdTimeoutHandler as never,
    playerJoinedHandler as never,
    playerLeftHandler as never,
    updateItemDetailsHandler as never,
    disconnectModalHandler as never,
    debugLogHandler as never,
  );
  service.onModuleInit();

  return {
    service,
    handlers: {
      connectionHandler,
      tradeStartedHandler,
      tradeAcceptRequestedHandler,
      playerLeftHandler,
    },
  };
}

describe("EventManagerService", () => {
  it("serializes trade events for the same bot", async () => {
    const { service, handlers } = createEventManager();
    const gate = deferred<void>();
    const sequence: string[] = [];

    handlers.tradeStartedHandler.handle.mockImplementation(async () => {
      sequence.push("start:begin");
      await gate.promise;
      sequence.push("start:end");
    });
    handlers.tradeAcceptRequestedHandler.handle.mockImplementation(async () => {
      sequence.push("accept");
    });

    const startPromise = service.handleEvent(
      "trade_started",
      makeTradeStartedMessage({ botId: "bot-1" }),
      makeWs(),
    );
    const acceptPromise = service.handleEvent(
      "trade_accept_requested",
      makeTradeAcceptMessage({ botId: "bot-1", botTradeId: 123 }),
      makeWs(),
    );

    await flushPromises();
    expect(sequence).toEqual(["start:begin"]);

    gate.resolve();
    await Promise.all([startPromise, acceptPromise]);

    expect(sequence).toEqual(["start:begin", "start:end", "accept"]);
  });

  it("allows different bots to run in parallel", async () => {
    const { service, handlers } = createEventManager();
    const gate = deferred<void>();
    const sequence: string[] = [];

    handlers.tradeStartedHandler.handle.mockImplementation(
      async (message: { botId: string }) => {
        if (message.botId === "bot-1") {
          sequence.push("bot-1:begin");
          await gate.promise;
          sequence.push("bot-1:end");
          return;
        }
        sequence.push("bot-2");
      },
    );

    const first = service.handleEvent(
      "trade_started",
      makeTradeStartedMessage({ botId: "bot-1" }),
      makeWs(),
    );
    const second = service.handleEvent(
      "trade_started",
      makeTradeStartedMessage({ botId: "bot-2" }),
      makeWs("bot-2"),
    );

    await flushPromises();
    expect(sequence).toEqual(["bot-1:begin", "bot-2"]);

    gate.resolve();
    await Promise.all([first, second]);
    expect(sequence).toEqual(["bot-1:begin", "bot-2", "bot-1:end"]);
  });

  it("serializes on_connect with later bot work for the same bot", async () => {
    const { service, handlers } = createEventManager();
    const gate = deferred<void>();
    const sequence: string[] = [];

    handlers.connectionHandler.handle.mockImplementation(async () => {
      sequence.push("connect:begin");
      await gate.promise;
      sequence.push("connect:end");
    });
    handlers.tradeStartedHandler.handle.mockImplementation(async () => {
      sequence.push("trade:start");
    });

    const connectPromise = service.handleEvent(
      "on_connect",
      makeOnConnectMessage({ botId: "bot-1", id: "bot-1" }),
      makeWs(),
    );
    const tradePromise = service.handleEvent(
      "trade_started",
      makeTradeStartedMessage({ botId: "bot-1" }),
      makeWs(),
    );

    await flushPromises();
    expect(sequence).toEqual(["connect:begin"]);

    gate.resolve();
    await Promise.all([connectPromise, tradePromise]);

    expect(sequence).toEqual(["connect:begin", "connect:end", "trade:start"]);
  });

  it("keeps the bot queue alive after a handler failure", async () => {
    const { service, handlers } = createEventManager();
    const sequence: string[] = [];

    handlers.tradeStartedHandler.handle.mockImplementation(async () => {
      sequence.push("start");
      throw new Error("boom");
    });
    handlers.tradeAcceptRequestedHandler.handle.mockImplementation(async () => {
      sequence.push("accept");
    });

    const [startResult, acceptResult] = await Promise.all([
      service.handleEvent(
        "trade_started",
        makeTradeStartedMessage({ botId: "bot-1" }),
        makeWs(),
      ),
      service.handleEvent(
        "trade_accept_requested",
        makeTradeAcceptMessage({ botId: "bot-1", botTradeId: 123 }),
        makeWs(),
      ),
    ]);

    expect(startResult).toBe(false);
    expect(acceptResult).toBe(true);
    expect(sequence).toEqual(["start", "accept"]);
  });

  it("serializes player_left behind in-flight trade work for the same bot", async () => {
    const { service, handlers } = createEventManager();
    const gate = deferred<void>();
    const sequence: string[] = [];

    handlers.tradeStartedHandler.handle.mockImplementation(async () => {
      sequence.push("start:begin");
      await gate.promise;
      sequence.push("start:end");
    });
    handlers.playerLeftHandler.handle.mockImplementation(async () => {
      sequence.push("player_left");
    });

    const startPromise = service.handleEvent(
      "trade_started",
      makeTradeStartedMessage({ botId: "bot-1" }),
      makeWs(),
    );
    const playerLeftPromise = service.handleEvent(
      "player_left",
      makePlayerLeftMessage({ botId: "bot-1", playerId: 1001 }),
      makeWs(),
    );

    await flushPromises();
    expect(sequence).toEqual(["start:begin"]);

    gate.resolve();
    await Promise.all([startPromise, playerLeftPromise]);

    expect(sequence).toEqual(["start:begin", "start:end", "player_left"]);
  });
});
