import type { Bot } from "@bloxswaps/database";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import type { BotWebSocket } from "../../common/types/connection.types";
import { HANDLER_TIMEOUT_MS } from "../../constants/bot.constants";
import type { BaseEventHandler } from "./handlers/base.handler";
import { ConnectionHandler } from "./handlers/connection/connection.handler";
import { DisconnectModalHandler } from "./handlers/connection/disconnect-modal.handler";
import { DebugLogHandler } from "./handlers/debug/debug-log.handler";
import { UpdateItemDetailsHandler } from "./handlers/inventory/update-item-details.handler";
import { PlayerJoinedHandler } from "./handlers/player/player-joined.handler";
import { PlayerLeftHandler } from "./handlers/player/player-left.handler";
import { SettlementCorruptHandler } from "./handlers/settlement/settlement-corrupt.handler";
import { SettlementReplayHandler } from "./handlers/settlement/settlement-replay.handler";
import { TradeAcceptRequestedHandler } from "./handlers/trade/trade-accept-requested.handler";
import { TradeCancelledHandler } from "./handlers/trade/trade-cancelled.handler";
import { TradeCompletedHandler } from "./handlers/trade/trade-completed.handler";
import { TradeIdTimeoutHandler } from "./handlers/trade/trade-id-timeout.handler";
import { TradeStartedHandler } from "./handlers/trade/trade-started.handler";
import { TradeUpdatedHandler } from "./handlers/trade/trade-updated.handler";
import type { EventType, WebSocketMessage } from "./schemas";
import { buildMessageLogContext } from "./utils/trade-logging";

/**
 * Modern Event Manager
 * Clean, scalable event handling system with categorized handlers
 */
@Injectable()
export class EventManagerService implements OnModuleInit {
  private readonly logger = new Logger(EventManagerService.name);
  private handlers = new Map<EventType, BaseEventHandler>();
  private readonly botEventQueues = new Map<Bot["id"], Promise<void>>();

  constructor(
    private readonly connectionHandler: ConnectionHandler,
    private readonly tradeStartedHandler: TradeStartedHandler,
    private readonly tradeUpdatedHandler: TradeUpdatedHandler,
    private readonly tradeAcceptRequestedHandler: TradeAcceptRequestedHandler,
    private readonly tradeCompletedHandler: TradeCompletedHandler,
    private readonly tradeCancelledHandler: TradeCancelledHandler,
    private readonly tradeIdTimeoutHandler: TradeIdTimeoutHandler,
    private readonly playerJoinedHandler: PlayerJoinedHandler,
    private readonly playerLeftHandler: PlayerLeftHandler,
    private readonly updateItemDetailsHandler: UpdateItemDetailsHandler,
    private readonly disconnectModalHandler: DisconnectModalHandler,
    private readonly debugLogHandler: DebugLogHandler,
    private readonly settlementReplayHandler: SettlementReplayHandler,
    private readonly settlementCorruptHandler: SettlementCorruptHandler,
  ) {}

  onModuleInit(): void {
    this.registerHandlers();
  }

  /**
   * Register all event handlers
   */
  private registerHandlers(): void {
    // Connection events
    this.registerHandler("on_connect", this.connectionHandler);

    // Trade events
    this.registerHandler("trade_started", this.tradeStartedHandler);
    this.registerHandler("trade_updated", this.tradeUpdatedHandler);
    this.registerHandler(
      "trade_accept_requested",
      this.tradeAcceptRequestedHandler,
    );
    this.registerHandler("trade_completed", this.tradeCompletedHandler);
    this.registerHandler("trade_cancelled", this.tradeCancelledHandler);
    this.registerHandler("trade_id_timeout", this.tradeIdTimeoutHandler);
    this.registerHandler("settlement_replay", this.settlementReplayHandler);
    this.registerHandler("settlement_corrupt", this.settlementCorruptHandler);

    // Player events
    this.registerHandler("player_joined", this.playerJoinedHandler);
    this.registerHandler("player_left", this.playerLeftHandler);

    // Inventory events
    this.registerHandler("update_item_details", this.updateItemDetailsHandler);

    // Bot lifecycle events
    this.registerHandler("disconnect_modal", this.disconnectModalHandler);

    // Debug events
    this.registerHandler("debug_log", this.debugLogHandler);

    this.logger.log(`Registered ${this.handlers.size} event handlers`);
  }

  /**
   * Register a single event handler
   */
  private registerHandler(
    eventType: EventType,
    handler: BaseEventHandler,
  ): void {
    this.handlers.set(eventType, handler);
  }

  /**
   * Handle an incoming WebSocket event.
   * Trade events are serialized per-bot to prevent overlapping handlers
   * from racing on shared in-memory state.
   */
  async handleEvent(
    eventType: EventType,
    message: WebSocketMessage,
    ws: BotWebSocket,
    receivedAt?: number,
  ): Promise<boolean> {
    const handler = this.handlers.get(eventType);
    if (!handler) {
      this.logger.warn(`No handler found for event type: ${eventType}`);
      return false;
    }

    if (this.requiresBotSerialization(eventType))
      return this.enqueueForBot(
        message.botId,
        eventType,
        handler,
        message,
        ws,
        receivedAt,
      );

    return this.executeHandler(eventType, handler, message, ws);
  }

  // settlement_replay is deliberately NOT serialized: it touches no shared bot state, and on
  // reconnect a bot's journal entries would queue ahead of its live trade events.
  private requiresBotSerialization(eventType: EventType): boolean {
    return (
      eventType.startsWith("trade_") ||
      eventType === "player_left" ||
      eventType === "on_connect"
    );
  }

  private async enqueueForBot(
    botId: Bot["id"],
    eventType: EventType,
    handler: BaseEventHandler,
    message: WebSocketMessage,
    ws: BotWebSocket,
    receivedAt?: number,
  ): Promise<boolean> {
    const enqueuedAt = Date.now();
    const prev = this.botEventQueues.get(botId) ?? Promise.resolve();
    const next = prev.then(() => {
      const handlerStartAt = Date.now();
      const queueWaitMs = handlerStartAt - enqueuedAt;
      const totalWaitMs = receivedAt
        ? handlerStartAt - receivedAt
        : queueWaitMs;

      if (queueWaitMs > 1000) {
        this.logger.warn(
          `[QUEUE_STALL] ${eventType} for bot ${botId} waited ${queueWaitMs}ms in queue (${totalWaitMs}ms since gateway receive)`,
        );
      }

      return this.executeHandler(eventType, handler, message, ws);
    });
    // Swallow rejections so the queue chain never breaks for subsequent events
    this.botEventQueues.set(
      botId,
      next.then(
        () => {},
        () => {},
      ),
    );
    return next;
  }

  private async executeHandler(
    eventType: EventType,
    handler: BaseEventHandler,
    message: WebSocketMessage,
    ws: BotWebSocket,
  ): Promise<boolean> {
    const startAt = Date.now();
    try {
      const messageContext = buildMessageLogContext(message);
      const isValid = await handler.validate(message);
      if (!isValid) {
        this.logger.warn(`Validation failed for ${eventType}`, messageContext);
        return false;
      }

      await this.withHandlerTimeout(
        eventType,
        message.botId,
        handler.handle(message, ws),
      );
      return true;
    } catch (error) {
      this.logger.error(`Error handling ${eventType} event`, {
        ...buildMessageLogContext(message),
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    } finally {
      const runtimeMs = Date.now() - startAt;
      if (runtimeMs > 1000)
        this.logger.warn(
          `[SLOW_HANDLER] ${eventType} for bot ${message.botId} ran for ${runtimeMs}ms`,
        );
    }
  }

  // Bound a handler so a hung await (redis/emulator) can't freeze the bot's serial
  // queue. On timeout the work is abandoned (not cancelled) and the queue moves on.
  private withHandlerTimeout(
    eventType: EventType,
    botId: Bot["id"],
    work: Promise<void>,
  ): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              `[HANDLER_TIMEOUT] ${eventType} for bot ${botId} exceeded ${HANDLER_TIMEOUT_MS}ms`,
            ),
          ),
        HANDLER_TIMEOUT_MS,
      );
    });
    return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
  }

  /**
   * Get list of registered event types
   */
  getRegisteredEvents(): EventType[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Check if an event type is supported
   */
  supportsEvent(eventType: string): boolean {
    return this.handlers.has(eventType as EventType);
  }

  /**
   * Get handler for a specific event type
   */
  getHandler(eventType: EventType): BaseEventHandler | undefined {
    return this.handlers.get(eventType);
  }
}
