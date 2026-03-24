import { describe, expect, it, vi } from "vitest";
import {
  createHandlerContextMock,
  makeTradeIdTimeoutMessage,
  makeTradeState,
} from "../../../../../test/test-helpers";
import { TradeIdTimeoutHandler } from "../../../handlers/trade/trade-id-timeout.handler";

const { sendDiscordNotification } = vi.hoisted(() => ({
  sendDiscordNotification: vi.fn(),
}));

vi.mock("../../../../../common/utils/discord-notification", () => ({
  sendDiscordNotification,
}));

describe("TradeIdTimeoutHandler", () => {
  it("alerts when a trade is still active and no botTradeId arrived", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeIdTimeoutHandler(setup.ctx);

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });
    setup.mocks.gameSessionManager.formatTradeHistory.mockReturnValue(
      "history",
    );

    await handler.handle(makeTradeIdTimeoutMessage());

    expect(sendDiscordNotification).toHaveBeenCalledWith(
      expect.stringContaining("Trade ID Timeout"),
      expect.anything(),
    );
  });

  it("ignores a timeout when the trade already resolved", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeIdTimeoutHandler(setup.ctx);

    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });

    await handler.handle(makeTradeIdTimeoutMessage());

    expect(sendDiscordNotification).not.toHaveBeenCalled();
  });
});
