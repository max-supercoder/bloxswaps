import {
  BOT_STATE_TTL_SECONDS,
  type BotLobbyState,
  type BotStateSnapshot,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { PubSubService, RedisService } from "@bloxswaps/nest";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { WebSocket } from "ws";
import { BotService } from "../bot/bot.service";
import { RobloxBlockQueueService } from "../roblox/roblox-block-queue.service";
import { SocialService } from "../social/social.service";
import { GameSessionManagerService } from "./game-session-manager.service";

// Held as a reference by the services that own a transition — injecting this service is circular
export interface BotStateNotifier {
  publish(botId: Bot["id"]): void;
}

/**
 * Writes the runtime half of every bot's read model to `bot:state:<botId>` and announces the delta on
 * `bot:state`. A field this process cannot source is published as null, never a plausible zero.
 */
@Injectable()
export class BotStatePublisherService
  implements BotStateNotifier, OnModuleInit
{
  private readonly logger = new Logger(BotStatePublisherService.name);

  // A disconnected or reconnect-looping bot stays in here, so its snapshot refreshes instead of expiring
  private readonly knownBots = new Set<Bot["id"]>();
  private readonly lobbies = new Map<Bot["id"], BotLobbyState>();
  private readonly inventorySyncedAt = new Map<Bot["id"], number>();

  constructor(
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly botService: BotService,
    private readonly socialService: SocialService,
    private readonly blockQueue: RobloxBlockQueueService,
    private readonly redis: RedisService,
    private readonly pubSub: PubSubService,
  ) {}

  onModuleInit(): void {
    this.botService.setBotStateNotifier(this);
    this.gameSessionManager.setBotStateNotifier(this);
  }

  recordLobbyReconcile(botId: Bot["id"], count: BotLobbyState["count"]): void {
    this.lobbies.set(botId, { count, reconciledAt: Date.now() });
    this.publish(botId);
  }

  // The lobby is gone, which is not a count of 0 — a live one always seats the bot itself.
  clearLobby(botId: Bot["id"]): void {
    this.lobbies.delete(botId);
    this.publish(botId);
  }

  recordInventorySync(botId: Bot["id"]): void {
    this.inventorySyncedAt.set(botId, Date.now());
    this.publish(botId);
  }

  // Fire-and-forget: called from reconnect, trade and websocket paths, so it must never reject into one
  publish(botId: Bot["id"]): void {
    this.knownBots.add(botId);
    this.write(botId).catch((error) =>
      this.logger.error(`Failed to publish state for bot ${botId}:`, error),
    );
  }

  // Periodic refresh well inside BOT_STATE_TTL_SECONDS, on the gateway's existing cleanup interval
  publishAll(): void {
    for (const botId of this.knownBots) this.publish(botId);
  }

  private async write(botId: Bot["id"]): Promise<void> {
    await this.redis.setBotState(
      botId,
      this.snapshot(botId),
      BOT_STATE_TTL_SECONDS,
    );
    await this.pubSub.publish("bot:state", { botId });
  }

  private snapshot(botId: Bot["id"]): BotStateSnapshot {
    const ws = this.botService.getActiveBots().get(botId);
    const session = this.gameSessionManager.getBotState(botId);
    const trade = session?.currentTrade;
    const inGame = this.botService.isInGame(botId);

    return {
      ws: {
        open: ws?.readyState === WebSocket.OPEN,
        lastPongAt: ws?.lastPongAt ?? null,
        missedPongs: ws?.missedPongs ?? null,
      },
      // A session with no presence reading yet is not "not in game" — hold it back until measured
      session:
        session && inGame !== null
          ? {
              inGame,
              inOwnServer: this.socialService.isInOwnServer(botId),
              lastActivity: session.lastActivity,
            }
          : null,
      lobby: this.lobbies.get(botId) ?? null,
      // No adb reachability or boot timestamp is retained anywhere in this process.
      emulator: null,
      recovery: this.botService.recoveryState(botId),
      trade: trade
        ? {
            botTradeId: trade.tradeId,
            robloxUsername: trade.robloxUsername,
            startedAt: trade.startedAt ?? null,
          }
        : null,
      budgets: this.blockQueue.budgets(botId),
      lists: this.socialService.listSizes(botId),
      // The bot has no drain concept, and the captcha poller owns its own key.
      drain: null,
      captcha: null,
      inventorySyncedAt: this.inventorySyncedAt.get(botId) ?? null,
    };
  }
}
