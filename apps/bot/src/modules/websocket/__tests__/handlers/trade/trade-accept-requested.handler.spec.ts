import {
  BotTradeStatus,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import { MESSAGE_TYPES } from "../../../../../constants/messaging.constants";
import {
  createHandlerContextMock,
  makeBotTrade,
  makeBotTradeItem,
  makeTradeAcceptMessage,
  makeTradeState,
  makeUserTrade,
} from "../../../../../test/test-helpers";
import { TradeAcceptRequestedHandler } from "../../../handlers/trade/trade-accept-requested.handler";

describe("TradeAcceptRequestedHandler", () => {
  it("rejects when there is no active trade context", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: null,
    });

    await expect(handler.handle(makeTradeAcceptMessage())).rejects.toThrow(
      "No active trade found for bot bot-1",
    );

    expect(setup.mocks.gameSessionManager.declineTrade).toHaveBeenCalledWith(
      "bot-1",
      undefined,
    );
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("throws on a stale botTradeId without declining the live trade", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: makeTradeState({ tradeId: 123 }),
    });

    await expect(
      handler.handle(makeTradeAcceptMessage({ botTradeId: 999 })),
    ).rejects.toThrow("Stale trade_accept_requested");

    expect(setup.mocks.gameSessionManager.declineTrade).not.toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("prompts for missing user items instead of accepting", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 2, role: TradeRole.USER }),
      ],
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(
      makeUserTrade({ botTrades: [botTrade] }),
    );

    await handler.handle(
      makeTradeAcceptMessage({
        botTradeId: 123,
        tradeItems: {
          userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
          botItems: [],
        },
      }),
    );

    expect(setup.mocks.gameSessionManager.sendUserMessage).toHaveBeenCalledWith(
      "bot-1",
      MESSAGE_TYPES.ITEMS_NEEDED,
      "TraderOne",
      "1xSeer",
    );
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("prompts for extra user items instead of accepting", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
      ],
    });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(
      makeUserTrade({ botTrades: [botTrade] }),
    );

    await handler.handle(
      makeTradeAcceptMessage({
        botTradeId: 123,
        tradeItems: {
          userItems: [{ name: "Seer", quantity: 2, category: "Weapons" }],
          botItems: [],
        },
      }),
    );

    expect(setup.mocks.gameSessionManager.sendUserMessage).toHaveBeenCalledWith(
      "bot-1",
      MESSAGE_TYPES.EXTRA_ITEMS,
      "TraderOne",
      "1xSeer",
    );
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("cancels when observed bot items do not match expected bot items", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({ name: "Seer", quantity: 1, role: TradeRole.USER }),
        makeBotTradeItem({ name: "Laser", quantity: 1, role: TradeRole.APP }),
      ],
    });
    botTrade.trade.user.siteBalance = new Decimal(1000);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(
      makeUserTrade({ botTrades: [botTrade] }),
    );

    await expect(
      handler.handle(
        makeTradeAcceptMessage({
          botTradeId: 123,
          tradeItems: {
            userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
            botItems: [],
          },
        }),
      ),
    ).rejects.toThrow("Bot items mismatched");

    expect(setup.mocks.gameSessionManager.sendUserMessage).toHaveBeenCalledWith(
      "bot-1",
      MESSAGE_TYPES.TRADE_CANCELLED,
      "TraderOne",
      "Bot items mismatched",
    );
    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      expect.anything(),
    );
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("rejects when the parent trade is no longer active", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({ id: 123 });

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(null);

    await expect(
      handler.handle(makeTradeAcceptMessage({ botTradeId: 123 })),
    ).rejects.toThrow(
      `Parent trade ${botTrade.trade.id} no longer active for bot bot-1`,
    );

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      TradeCancelReason.PARENT_TRADE_INACTIVE,
    );
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("rejects fraudulent accepts before confirming the trade", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({
          name: "Laser",
          quantity: 1,
          role: TradeRole.APP,
          sellPrice: "50",
        }),
      ],
    });
    const parentTrade = makeUserTrade({
      status: TradeStatus.IN_PROGRESS,
      siteBalance: new Decimal(0),
      botTrades: [botTrade],
    });
    botTrade.trade.user.siteBalance = new Decimal(0);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(parentTrade);

    await expect(
      handler.handle(
        makeTradeAcceptMessage({
          botTradeId: 123,
          tradeItems: {
            userItems: [],
            botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
          },
        }),
      ),
    ).rejects.toThrow("Fraud detected for bot bot-1");

    expect(setup.mocks.tradeService.cancelEntireTrade).toHaveBeenCalledWith(
      botTrade.trade.id,
      TradeCancelReason.FRAUD_DETECTED,
    );
    expect(
      setup.mocks.notificationService.sendDiscordNotification,
    ).toHaveBeenCalled();
    expect(setup.mocks.gameSessionManager.acceptTrade).not.toHaveBeenCalled();
  });

  it("accepts when ids and items match", async () => {
    const setup = createHandlerContextMock();
    const handler = new TradeAcceptRequestedHandler(setup.ctx);
    const tradeState = makeTradeState({
      tradeId: 123,
      robloxUsername: "TraderOne",
    });
    const botTrade = makeBotTrade({
      id: 123,
      items: [
        makeBotTradeItem({
          name: "Seer",
          quantity: 1,
          role: TradeRole.USER,
          buyPrice: "10",
          sellPrice: "12",
        }),
        makeBotTradeItem({
          name: "Laser",
          quantity: 1,
          role: TradeRole.APP,
          buyPrice: "10",
          sellPrice: "12",
        }),
      ],
    });
    const parentTrade = makeUserTrade({
      status: TradeStatus.IN_PROGRESS,
      siteBalance: new Decimal(1000),
      botTrades: [botTrade],
    });
    botTrade.trade.user.siteBalance = new Decimal(1000);

    setup.mocks.botService.database.getBotById.mockResolvedValue({
      id: "bot-1",
      name: "BotOne",
    });
    setup.mocks.gameSessionManager.getBotState.mockReturnValue({
      currentTrade: tradeState,
    });
    setup.mocks.tradeService.getBotTradeById.mockResolvedValue(botTrade);
    setup.mocks.tradeService.getTradeById.mockResolvedValue(parentTrade);

    await handler.handle(
      makeTradeAcceptMessage({
        botTradeId: 123,
        tradeItems: {
          userItems: [{ name: "Seer", quantity: 1, category: "Weapons" }],
          botItems: [{ name: "Laser", quantity: 1, category: "Weapons" }],
        },
      }),
    );

    expect(setup.mocks.gameSessionManager.acceptTrade).toHaveBeenCalledWith(
      "bot-1",
    );
  });
});
