import { describe, expect, it } from "vitest";
import {
  createHandlerContextMock,
  makeTradeState,
  makeTradeUpdatedMessage,
} from "../../../../../test/test-helpers";
import { TradeUpdatedHandler } from "../../../handlers/trade/trade-updated.handler";

describe("TradeUpdatedHandler", () => {
  it("ignores updates when trade state is not initialized yet", async () => {
    const { ctx, mocks } = createHandlerContextMock();
    const handler = new TradeUpdatedHandler(ctx);

    mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });

    await handler.handle(makeTradeUpdatedMessage({ botTradeId: 123 }));

    expect(mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
  });

  it("ignores updates without a botTradeId", async () => {
    const { ctx, mocks } = createHandlerContextMock();
    mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });
    const handler = new TradeUpdatedHandler(ctx);

    await handler.handle(
      makeTradeUpdatedMessage({ botTradeId: undefined }) as never,
    );

    expect(mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
  });

  it("ignores updates for a different trade", async () => {
    const { ctx, mocks } = createHandlerContextMock();
    mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });
    const handler = new TradeUpdatedHandler(ctx);

    await handler.handle(makeTradeUpdatedMessage({ botTradeId: 999 }));

    expect(mocks.gameSessionManager.setBotTrade).not.toHaveBeenCalled();
  });

  it("updates the in-memory trade for an exact botTradeId match", async () => {
    const { ctx, mocks } = createHandlerContextMock();
    const currentTrade = makeTradeState({ tradeId: 123 });
    const handler = new TradeUpdatedHandler(ctx);
    const message = makeTradeUpdatedMessage({
      botTradeId: 123,
      userItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
      botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
    });

    mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade,
    });

    await handler.handle(message);

    expect(mocks.gameSessionManager.setBotTrade).toHaveBeenCalledWith(
      "bot-1",
      expect.objectContaining({
        tradeId: 123,
        userItems: message.userItems,
        botItems: message.botItems,
      }),
    );
  });
});
