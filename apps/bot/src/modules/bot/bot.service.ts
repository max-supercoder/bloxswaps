import {
  type BotRecoveryState,
  type BotSessionState,
  EMULATOR_REBOOT_ON_ATTEMPT,
  EMULATOR_RESTART_TIMEOUT_MS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  MAX_EMULATOR_ESCALATIONS,
  UNWIRED_BOT_IP,
} from "@bloxswaps/common";
import {
  type Bot,
  type BotCookie,
  BotDriver,
  BotTradeStatus,
} from "@bloxswaps/database";
import { PrismaService, RedisService } from "@bloxswaps/nest";
import {
  classifyRobloxFailure,
  PRESENCE_TYPE,
  RobloxClient,
} from "@bloxswaps/roblox";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { WebSocket } from "ws";
import type { BotWebSocket } from "../../common/types/connection.types";
import {
  AGENT_RESTART_ON_ATTEMPT,
  AGENT_TARGET_VERSION_ENV,
  BOT_CONNECTION_TIMEOUT_DURATION,
  RECONNECT_STABLE_WINDOW_MS,
  RECONNECT_STUCK_TIMEOUT_MS,
} from "../../constants/bot.constants";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { validateBotConnection } from "../../schemas/bot/bot.schema";
import { NotificationService } from "../notification/notification.service";
import type { BotStateNotifier } from "../websocket/bot-state-publisher.service";
import type { SettlementCorruptMessage } from "../websocket/schemas";
import {
  AdbRemoteDisabledError,
  AdbService,
  AgentNotConfiguredError,
  AgentRestartUnavailableError,
  EmulatorRestartBusyError,
} from "./adb.service";
import { AgentRosterService } from "./agent-roster.service";
import { VipServerService } from "./vip-server.service";

// A power-cycle can't be attempted right now (another restart holds the per-device or per-host slot).
// A retry-next-backoff, not a bot failure — the reconnect loop must not count it as a failed attempt.
class EmulatorRestartDeferredError extends Error {
  constructor() {
    super(
      "Emulator restart deferred — its device or host restart slot is busy",
    );
  }
}

// A queued launch-slot wait was abandoned because a watchdog/restart force-cleared the attempt.
// A silent skip like the deferred-restart case — not a bot failure, so it must not count an attempt.
class LaunchSlotAbandonedError extends Error {
  constructor() {
    super(
      "Launch-slot wait abandoned — the reconnect attempt was force-cleared",
    );
  }
}

// Live-set TTL outlasts the periodic refresh cadence — if the bot process dies
// the set expires within BOTS_LIVE_TTL_SECONDS and live inventory drops to zero.
const BOTS_LIVE_TTL_SECONDS = 90;

// Reverse of PRESENCE_TYPE (name -> value) so a new presence type is labelled automatically.
const PRESENCE_NAME: Record<number, string> = Object.fromEntries(
  Object.entries(PRESENCE_TYPE).map(([name, value]) => [value, name]),
);

/**
 * Bot Manager Service - Handles bot connections and reconnections
 */
@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);

  // Active bot connections
  private readonly activeBots = new Map<Bot["id"], BotWebSocket>();

  // Simple reconnection tracking
  // Token-owned so only the attempt that set it can clear it — a concurrent
  // clear or finally must not release a lock another attempt holds
  private readonly reconnecting = new Map<Bot["id"], symbol>();
  private readonly reconnectAttempts = new Map<Bot["id"], number>();
  // Escalating on every attempt past the threshold cold-boots the guest in a loop
  private readonly emulatorEscalations = new Map<Bot["id"], number>();
  private readonly escalationExhaustedAlerted = new Set<Bot["id"]>();
  private readonly lastReconnectTime = new Map<Bot["id"], number>();
  // When each bot's socket last registered — a drop within RECONNECT_STABLE_WINDOW_MS is scored a flap.
  private readonly connectedAt = new Map<Bot["id"], number>();

  // Bots already alerted as not-in-game, so the presence check doesn't re-alert them every tick.
  private readonly presenceDownAlerted = new Set<Bot["id"]>();

  // Reported by the lua on connect — the one identity of the bot's server that needs no cookie
  private readonly jobIdByBot = new Map<Bot["id"], string>();

  // Reported by the agent on connect — the build its process is running. In memory like the job
  // id: it is only true while that process holds the socket, so a column would outlive the fact.
  private readonly agentVersionByBot = new Map<Bot["id"], string>();

  // Whether that agent's item-name resolver actually loaded. It degrades to plain OCR silently
  // and keeps trading, so the only symptom on its own is cards being refused.
  private readonly resolverByBot = new Map<Bot["id"], string>();
  // Alerted once per bot per state, so a reconnect loop cannot spam the webhook.
  private readonly resolverAlerted = new Map<Bot["id"], string>();

  // Each bot's last presence reading, which checkBotPresence otherwise only alerts on. Absent until
  // a check has actually run for that bot — the read model reports that as not measured, not false.
  private readonly inGameByBot = new Map<
    Bot["id"],
    BotSessionState["inGame"]
  >();

  // Handed over by BotStatePublisherService at init: that service reads this one, so BotService
  // cannot inject it back without a circular dependency. Every call is fire-and-forget, so an unset
  // notifier is a silent no-op and the publisher's periodic refresh catches up.
  private botStateNotifier: BotStateNotifier | null = null;

  // Skip a presence check while the previous one is still running (a slow tick can outlast the interval).
  private presenceCheckInFlight = false;

  private liveSyncChain: Promise<void> = Promise.resolve();

  // Per-host launch stagger: tokens holding an in-flight launch slot + reconnects queued for one.
  // Leases are token-owned so a hung attempt's slot can be reclaimed out-of-band (releaseLease) and
  // its own late finally can't drop a newer attempt's slot — release is idempotent per token.
  private readonly hostLaunchActive = new Map<Bot["ip"], Set<symbol>>();
  private readonly hostLaunchWaiters = new Map<
    Bot["ip"],
    Array<{ token: symbol; grant: () => void; cancel: (error: Error) => void }>
  >();
  private readonly launchLeaseHost = new Map<symbol, Bot["ip"]>();

  // Emulator power-cycle guards: never race two restarts on the same device (keyed ip:adbPort), and
  // cap concurrent cold-boots per host since booting several Android guests at once thrashes it.
  private readonly restartingEmulators = new Set<string>();
  private readonly hostRestartActive = new Map<Bot["ip"], number>();

  // Bots already alerted that their emulator's adb-remote is off, so a human is pinged once rather
  // than every reconnect cycle. Cleared when the bot successfully reconnects.
  private readonly adbRemoteDisabledAlerted = new Set<Bot["id"]>();

  // Configuration
  // Disabling a bot needs a human to undo, so this sits well past a slow host: with the backoff below
  // it spans roughly 40 minutes of trying before the loop gives up on one.
  private readonly maxReconnectAttempts = 8;
  private readonly reconnectDelay = 30000; // 30 seconds between reconnect attempts
  private readonly checkIntervalMs = 10000; // 10s between periodic checks (reconnect + presence liveness)
  // Max concurrent Roblox launches per host so simultaneous reconnects don't thrash the GPU
  private readonly maxConcurrentLaunchesPerHost = 5;

  private checkIntervalRef: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly adbService: AdbService,
    private readonly agentRoster: AgentRosterService,
    private readonly notificationService: NotificationService,
    private readonly vipServerService: VipServerService,
    private readonly redis: RedisService,
    private readonly roblox: RobloxClient,
  ) {}

  async onModuleInit(): Promise<void> {
    this.startPeriodicCheck();
    // Before the bots start: a host with no roster has no agent task, so a restart for one of
    // its bots can only answer AGENT_NOT_CONFIGURED. Idempotent - an existing task is left alone.
    this.agentRoster
      .pushAll()
      .catch((err) => this.logger.error("Failed to push agent rosters:", err));
    this.startAllBots().catch((err) =>
      this.logger.error("Failed to start all bots during init:", err),
    );
  }

  onModuleDestroy(): void {
    if (this.checkIntervalRef) {
      clearInterval(this.checkIntervalRef);
      this.checkIntervalRef = null;
    }
    this.logger.log("Bot manager shut down");
  }

  /**
   * Public accessor for ADB service
   */
  get adb(): AdbService {
    return this.adbService;
  }

  /**
   * Get the active bots map
   */
  getActiveBots(): Map<Bot["id"], BotWebSocket> {
    return this.activeBots;
  }

  setBotStateNotifier(notifier: BotStateNotifier): void {
    this.botStateNotifier = notifier;
  }

  /** Roblox presence as of the last check — null where no check has read this bot yet. */
  isInGame(botId: Bot["id"]): BotSessionState["inGame"] | null {
    return this.inGameByBot.get(botId) ?? null;
  }

  /** The server instance the bot reported sitting in, straight from the lua. Null until it says. */
  reportedJobId(botId: Bot["id"]): string | null {
    return this.jobIdByBot.get(botId) ?? null;
  }

  setReportedJobId(botId: Bot["id"], jobId: string | null): void {
    if (jobId === null) {
      this.jobIdByBot.delete(botId);
      return;
    }
    this.jobIdByBot.set(botId, jobId);
  }

  /**
   * The build the agent process reported on connect. Null for a lua bot, which never
   * sends one, and for an agent that predates the field — absent means unknown, not stale.
   */
  reportedAgentVersion(botId: Bot["id"]): string | null {
    return this.agentVersionByBot.get(botId) ?? null;
  }

  setReportedAgentVersion(botId: Bot["id"], version: string | null): void {
    if (version === null) {
      this.agentVersionByBot.delete(botId);
      return;
    }
    this.agentVersionByBot.set(botId, version);
  }

  /** What the agent's resolver reported: ready:<n>:<icons>, stale:<n>, or degraded:<reason>. */
  reportedResolver(botId: Bot["id"]): string | null {
    return this.resolverByBot.get(botId) ?? null;
  }

  setReportedResolver(botId: Bot["id"], status: string | null): void {
    if (status === null) {
      this.resolverByBot.delete(botId);
      return;
    }
    this.resolverByBot.set(botId, status);
    if (status.startsWith("ready")) {
      this.resolverAlerted.delete(botId);
      return;
    }
    // A bot that keeps trading with a half-loaded resolver identifies items by OCR alone, which
    // is what the resolver exists to replace. Said once per state, not per reconnect.
    if (this.resolverAlerted.get(botId) === status) return;
    this.resolverAlerted.set(botId, status);
    this.prisma.bot
      .findUnique({ where: { id: botId }, select: { name: true, image: true } })
      .then((bot) => {
        if (!bot) return;
        this.notificationService.queueBotNotification(
          bot,
          `Item-name resolver is not fully loaded (\`${status}\`). The bot is still trading, but it is identifying cards by OCR alone - rebuild and redeploy the resolver index.`,
          VIP_SERVER_WEBHOOK,
          0xfee75c,
        );
      })
      .catch(() => {});
  }

  /** Reconnect progress for the ops read model — null until this bot has had an attempt. */
  recoveryState(botId: Bot["id"]): BotRecoveryState | null {
    const lastAttemptAt = this.lastReconnectTime.get(botId);
    if (lastAttemptAt === undefined) return null;

    return {
      attempt: this.reconnectAttempts.get(botId) ?? 0,
      reconnecting: this.reconnecting.has(botId),
      lastAttemptAt,
    };
  }

  /**
   * Handle bot connection success
   * @param botId - The ID of the bot to handle connection for
   * @param ws - The WebSocket connection for the bot
   */
  handleConnection(botId: Bot["id"], ws?: BotWebSocket): void {
    this.logger.log(
      `[HANDLE_CONNECTION] Called for bot ${botId}, ws provided: ${!!ws}`,
    );

    // Clear reconnection state — also release the in-flight attempt's launch-slot lease (the socket
    // is up, so its launch is done), which frees the slot for a queued reconnect and can't strand it.
    this.abandonReconnect(botId);
    this.adbRemoteDisabledAlerted.delete(botId);

    // Set last reconnect time to now
    this.lastReconnectTime.set(botId, Date.now());

    // Update the activeBots map if a WebSocket is provided
    if (ws) {
      this.activeBots.set(botId, ws);
      this.connectedAt.set(botId, Date.now());
      // Clear the attempt counter only once the socket holds RECONNECT_STABLE_WINDOW_MS — a connect
      // that flaps within it (a crash-looping app) keeps its attempts so the loop reaches the reboot.
      setTimeout(() => {
        if (this.activeBots.get(botId) !== ws) return;
        this.reconnectAttempts.delete(botId);
        this.emulatorEscalations.delete(botId);
        this.escalationExhaustedAlerted.delete(botId);
      }, RECONNECT_STABLE_WINDOW_MS);
      this.logger.log(
        `[HANDLE_CONNECTION] Bot ${botId} WebSocket connection established and registered`,
      );
      this.logger.log(
        `[HANDLE_CONNECTION] Active bots count: ${this.activeBots.size}`,
      );
      this.syncRedisLiveSet();
      this.initRedisBotLoad(botId);
    } else {
      // If no WebSocket is provided but we're being told the bot is connected,
      // we need to wait for the WebSocket connection to be established
      this.logger.log(
        `[HANDLE_CONNECTION] Bot ${botId} connection reported but WebSocket not yet available`,
      );
    }
  }

  /**
   * Handle bot disconnection
   * @param botId - The ID of the bot to handle disconnection for
   */
  handleDisconnection(botId: Bot["id"], ws?: BotWebSocket): void {
    if (ws && this.activeBots.get(botId) !== ws) return;
    if (this.activeBots.has(botId)) this.activeBots.delete(botId);
    // A socket that dropped within the window is a flap (a crash-looping app) — score it a failed
    // attempt so the reconnect loop climbs to the power-cycle instead of resetting on every cycle.
    const connectedAt = this.connectedAt.get(botId);
    this.connectedAt.delete(botId);
    if (connectedAt && Date.now() - connectedAt < RECONNECT_STABLE_WINDOW_MS)
      this.reconnectAttempts.set(
        botId,
        (this.reconnectAttempts.get(botId) ?? 0) + 1,
      );
    this.logger.log(`Bot ${botId} disconnected`);
    this.syncRedisLiveSet();

    this.prisma.bot
      .findUnique({ where: { id: botId } })
      .then((bot) => {
        if (!bot?.enabled) return;
        this.notificationService.queueBotNotification(
          bot,
          "Lost WebSocket connection, will attempt reconnect.",
          VIP_SERVER_WEBHOOK,
          0xed4245,
        );
      })
      .catch((err) =>
        this.logger.error("Failed to send disconnect notification", err),
      );
  }

  /**
   * Push the current activeBots snapshot to redis bots:live. Fire-and-forget —
   * a transient redis failure here is corrected by the next periodic refresh.
   */
  private syncRedisLiveSet(): void {
    const snapshot = [...this.activeBots.keys()];
    this.liveSyncChain = this.liveSyncChain
      .then(async () => {
        await this.redis.setBotsLive(snapshot, BOTS_LIVE_TTL_SECONDS);
        // A lobby owner is live but not tradable: its Lua fires
        // SetRequestsEnabled(false) and skips the trade bootstrap, so a leg
        // allocated to one can never complete. Seen live — a real trade split
        // across two legs and put one on the lobby bot, where it sat.
        const tradable = await this.prisma.bot.findMany({
          where: { id: { in: snapshot }, lobbyOwner: false },
          select: { id: true },
        });
        await this.redis.setTradableBots(
          tradable.map((bot) => bot.id),
          BOTS_LIVE_TTL_SECONDS,
        );
      })
      .catch((err) => this.logger.error("Failed to sync bots:live:", err));
  }

  // Seed bots:load with the bot's IN_PROGRESS count on connect. NX so we never
  // clobber the live score the API mutates via ZINCRBY on allocate/settle.
  private initRedisBotLoad(botId: Bot["id"]): void {
    this.prisma.botTrade
      .count({ where: { botId, status: BotTradeStatus.IN_PROGRESS } })
      .then((load) =>
        this.redis
          .getClient()
          .zAdd("bots:load", { score: load, value: botId }, { NX: true }),
      )
      .catch((err) =>
        this.logger.error(`Failed to seed initial load for ${botId}:`, err),
      );
  }

  /**
   * Start all bots from database
   */
  private async startAllBots(): Promise<void> {
    try {
      const bots = await this.prisma.bot.findMany({ where: { enabled: true } });
      this.logger.log(`Found ${bots.length} bots in database`);

      // Process bots with a delay between each
      for (const bot of bots) {
        this.tryReconnect(bot.id).catch((err) =>
          this.logger.error(`Error reconnecting bot ${bot.id}:`, err),
        );
        await new Promise((r) => setTimeout(r, 5000)); // 5 second delay between bots
      }
    } catch (error) {
      this.logger.error("Failed to start bots:", error);
    }
  }

  /**
   * Start periodic check
   */
  private startPeriodicCheck(): void {
    // Run initial check
    this.checkBots().catch((err) =>
      this.logger.error("Error in initial bot check:", err),
    );

    // Set up interval
    this.checkIntervalRef = setInterval(() => {
      this.checkBots().catch((err) =>
        this.logger.error("Error in periodic bot check:", err),
      );
    }, this.checkIntervalMs);
  }

  /**
   * Check all bots and reconnect if needed.
   * Also refreshes the bots:registered + bots:live redis sets — colocated with
   * the reconnect loop so we share the check cadence the live-set TTL depends on.
   */
  private async checkBots(): Promise<void> {
    try {
      this.refreshRedisBotPresence().catch((err) =>
        this.logger.error("Failed to refresh bot presence in redis:", err),
      );

      const bots = await this.prisma.bot.findMany({ where: { enabled: true } });

      for (const bot of bots) {
        // Trust the socket, not the map: a dead entry left by a diverged close would otherwise skip
        // this bot on every tick forever, and only a manual restart would ever bring it back.
        const live = this.activeBots.get(bot.id);
        if (live?.readyState === WebSocket.OPEN) continue;
        if (live) {
          this.logger.warn(
            `[RECONNECT] Reclaiming bot ${bot.id} from a socket that is no longer open`,
          );
          this.handleDisconnection(bot.id, live);
          this.activeBots.delete(bot.id);
        }

        // Skip if currently reconnecting — but a lock held past the worst-case attempt is hung (a
        // launch slot that never freed, a timeout-less call), so force-clear it and retry now.
        if (this.reconnecting.has(bot.id)) {
          if (
            Date.now() - (this.lastReconnectTime.get(bot.id) ?? 0) <=
            RECONNECT_STUCK_TIMEOUT_MS
          )
            continue;
          this.logger.warn(
            `[RECONNECT] Clearing stuck reconnect lock for bot ${bot.id}`,
          );
          this.abandonReconnect(bot.id);
        }

        // Try to reconnect
        this.tryReconnect(bot.id).catch((err) =>
          this.logger.error(`Error reconnecting bot ${bot.id}:`, err),
        );
      }

      this.checkBotPresence(bots).catch((err) =>
        this.logger.error("Failed bot presence check:", err),
      );
    } catch (error) {
      this.logger.error("Error checking bots:", error);
    }
  }

  /**
   * Presence-based liveness: alert once when an enabled bot isn't in-game (logged out / crashed),
   * skipping bots the reconnect loop is already relaunching.
   */
  private async checkBotPresence(bots: Bot[]): Promise<void> {
    // A slow tick can outlast the interval — don't stack a second check on top of an in-flight one.
    if (this.presenceCheckInFlight) return;
    this.presenceCheckInFlight = true;
    try {
      const presences = await this.roblox.getUsersPresence(
        bots.map((bot) => Number(bot.id)),
      );
      const presenceByUserId = new Map(
        presences.map((p) => [String(p.userId), p]),
      );

      for (const bot of bots) {
        const type = presenceByUserId.get(bot.id)?.userPresenceType;
        const inGame = type === PRESENCE_TYPE.InGame;
        this.inGameByBot.set(bot.id, inGame);

        if (inGame) {
          // Recovered — clear the flag, and announce it only if we'd alerted this bot as down.
          if (this.presenceDownAlerted.delete(bot.id))
            this.notificationService.queueDiscordNotification(
              `**✅ Bot back in-game**\n**Bot:** ${bot.name} (${bot.id})`,
              VIP_SERVER_WEBHOOK,
            );
          continue;
        }

        // The reconnect loop already owns bots it's relaunching — don't double-alert those.
        if (this.reconnecting.has(bot.id)) continue;
        if (this.presenceDownAlerted.has(bot.id)) continue;

        this.presenceDownAlerted.add(bot.id);
        // Awaited, not batched: presenceDownAlerted latches on this alert, so one lost message means
        // the bot's outage is never reported again for as long as it stays down.
        void this.notificationService.sendDiscordNotification(
          `**⚠️ Bot not in-game**\n**Bot:** ${bot.name} (${bot.id})\n**Presence:** ${PRESENCE_NAME[type ?? -1] ?? "Unknown"}`,
          VIP_SERVER_WEBHOOK,
        );
      }
    } finally {
      this.presenceCheckInFlight = false;
    }
  }

  // Registered set is permanent — counts disabled bots' inventories toward
  // stock-limit checks, so we SADD every bot id (no enabled filter).
  private async refreshRedisBotPresence(): Promise<void> {
    this.syncRedisLiveSet();
    const rows = await this.prisma.bot.findMany({ select: { id: true } });
    await this.redis.getClient().sAdd(
      "bots:registered",
      rows.map((r) => r.id),
    );
  }

  /**
   * Clear all reconnection state for a bot, allowing a fresh restart
   */
  clearReconnectState(botId: Bot["id"]): void {
    this.abandonReconnect(botId);
    this.reconnectAttempts.delete(botId);
    this.emulatorEscalations.delete(botId);
    this.escalationExhaustedAlerted.delete(botId);
    this.lastReconnectTime.delete(botId);
    this.connectedAt.delete(botId);
    this.logger.log(`[BOT_MANAGER] Cleared reconnect state for bot ${botId}`);
  }

  // Force-abandon a bot's in-flight reconnect: reclaim its launch-slot lease (a hung attempt holds
  // one and its own finally may never run) then drop the lock so a fresh attempt can start.
  private abandonReconnect(botId: Bot["id"]): void {
    const token = this.reconnecting.get(botId);
    if (!token) return;
    this.reconnecting.delete(botId);
    this.releaseLease(token);
  }

  // A newer attempt (or a restart/watchdog force-clear) has taken this bot from us. Re-checked before
  // each device side effect so a superseded attempt stops instead of racing the current one on-device.
  private isReconnectSuperseded(botId: Bot["id"], token: symbol): boolean {
    return this.reconnecting.get(botId) !== token;
  }

  /**
   * Force a fresh restart. Clear any live connection AND the reconnecting lock so tryReconnect's
   * guards can't no-op — a forced restart must win even over a hung in-flight attempt (adb ops
   * serialize on the device lock, so a brief overlap can't corrupt the launch).
   */
  async restartBot(botId: Bot["id"]): Promise<void> {
    this.activeBots.get(botId)?.terminate();
    this.activeBots.delete(botId);
    this.reconnectAttempts.delete(botId);
    this.emulatorEscalations.delete(botId);
    this.escalationExhaustedAlerted.delete(botId);
    this.lastReconnectTime.delete(botId);
    this.connectedAt.delete(botId);
    this.abandonReconnect(botId);
    this.syncRedisLiveSet();
    await this.tryReconnect(botId, true);
  }

  // A corrupt journal entry only exists on the emulator, so the alert has to go and fetch it.
  async readSettlementJournalFile(
    botId: Bot["id"],
    file: SettlementCorruptMessage["file"],
  ): Promise<string> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    if (!bot.adbPort)
      throw new Error(`Bot ${botId} has no adb port configured`);

    return this.adbService.readSettlementJournalFile(bot.ip, bot.adbPort, file);
  }

  private acquireLaunchSlot(host: Bot["ip"], token: symbol): Promise<void> {
    this.launchLeaseHost.set(token, host);
    const active = this.hostLaunchActive.get(host) ?? new Set<symbol>();
    this.hostLaunchActive.set(host, active);
    if (active.size < this.maxConcurrentLaunchesPerHost) {
      active.add(token);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const waiters = this.hostLaunchWaiters.get(host) ?? [];
      waiters.push({
        token,
        grant: () => {
          active.add(token);
          resolve();
        },
        cancel: reject,
      });
      this.hostLaunchWaiters.set(host, waiters);
    });
  }

  // Release the slot a token holds, or cancel its queued wait. Idempotent by token: a stale attempt's
  // late finally — after a watchdog/restart already reclaimed its lease — is a no-op, so it can't drop
  // a newer holder's slot. A freed active slot is handed to the next queued waiter.
  private releaseLease(token: symbol): void {
    const host = this.launchLeaseHost.get(token);
    if (!host) return;
    this.launchLeaseHost.delete(token);

    if (this.hostLaunchActive.get(host)?.delete(token)) {
      this.hostLaunchWaiters.get(host)?.shift()?.grant();
      return;
    }

    const waiters = this.hostLaunchWaiters.get(host);
    const index = waiters?.findIndex((waiter) => waiter.token === token) ?? -1;
    if (waiters && index !== -1)
      waiters.splice(index, 1)[0].cancel(new LaunchSlotAbandonedError());
  }

  /**
   * Try to reconnect a bot
   * @param botId - The ID of the bot to reconnect
   */
  async tryReconnect(botId: Bot["id"], force = false): Promise<void> {
    if (this.reconnecting.has(botId)) return;

    const attempts = this.reconnectAttempts.get(botId) || 0;
    if (attempts >= this.maxReconnectAttempts) {
      this.logger.error(
        `Bot ${botId} exceeded max reconnect attempts (${this.maxReconnectAttempts}), disabling bot`,
      );

      await this.prisma.bot.update({
        where: { id: botId },
        data: { enabled: false },
      });
      this.clearReconnectState(botId);

      this.notificationService.sendDiscordNotification(
        `Bot ${botId} has been disabled after ${this.maxReconnectAttempts} failed reconnect attempts.`,
      );

      return;
    }

    const backoffDelay = Math.min(700000, this.reconnectDelay * 2 ** attempts);
    if (Date.now() - (this.lastReconnectTime.get(botId) || 0) < backoffDelay)
      return;

    const token = Symbol();
    this.reconnecting.set(botId, token);
    this.lastReconnectTime.set(botId, Date.now());
    this.botStateNotifier?.publish(botId);

    try {
      this.logger.log(
        `[RECONNECT] Starting attempt for bot ${botId} (${attempts + 1}/${this.maxReconnectAttempts})`,
      );

      const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
      if (!bot) throw new Error(`Bot ${botId} not found in database`);
      if (!bot.ip) throw new Error(`Bot ${botId} has no ip configured`);

      // An operator unwired it, so there is no emulator to dial. A bare return, not a throw: a
      // throw here is scored as a failed attempt, and enough of those disable the bot outright -
      // turning "I detached this bot for a moment" into a row a human has to switch back on.
      if (bot.adbPort === null || bot.ip === UNWIRED_BOT_IP) {
        this.logger.log(
          `[RECONNECT] Bot ${botId} is not wired to an emulator, skipping`,
        );
        return;
      }

      // Cap concurrent launches per host so reconnect storms don't thrash the GPU
      await this.acquireLaunchSlot(bot.ip, token);
      try {
        // A restart/watchdog may have force-cleared us while we were acquiring (e.g. blocked on the DB
        // read under pool exhaustion). We now hold a real slot but a newer attempt owns the bot — bail
        // so the finally releases it, instead of launching as an orphan whose slot nothing can reclaim.
        if (this.isReconnectSuperseded(botId, token)) return;

        // The bot may have self-healed (its own WS reconnect) while queued for a
        // slot — don't reset its VIP server or relaunch a bot that's already live.
        // A forced restart overrides this: a socket reconnect ≠ in-game health.
        if (!force && this.activeBots.has(botId)) {
          this.logger.log(
            `[RECONNECT] Bot ${botId} reconnected while queued, skipping relaunch`,
          );
          return;
        }

        const cookie = await this.getValidatedCookie(bot);

        // Lobby-owner bots host a VIP server — make sure it's joinable before launch.
        // Skipped once a linkCode is set: the check resolves the server this bot
        // OWNS, but a bot can be pointed at a server owned by another account, and
        // resetting then rotates the wrong server and overwrites a deliberate value.
        // A bot with no linkCode has nothing to lose, so it still gets healed.
        if (bot.lobbyOwner && !bot.linkCode) {
          try {
            const { joinCode } =
              await this.vipServerService.ensureJoinableForBot(bot, cookie);
            bot.linkCode = joinCode;
          } catch (err) {
            this.logger.warn(
              `[RECONNECT] VIP joinability check failed for bot ${botId}: ${err instanceof Error ? err.message : String(err)}`,
            );
          }
        }

        // Superseded during the cookie/VIP awaits — stop before the launch so we don't relaunch the
        // device under the newer attempt (its lease is already reclaimed; ours frees via the finally).
        if (this.isReconnectSuperseded(botId, token)) return;

        await this.initializeBot(bot, cookie);
        // An agent bot launched nothing — initializeBot returns before touching the device, because
        // the supervisor on its host owns that. Holding a launch slot through the wait below would
        // block real relaunches on the same host for the whole connection timeout while this
        // attempt does nothing but wait. Idempotent, so the finally still runs harmlessly.
        if (bot.driver === BotDriver.AGENT) this.releaseLease(token);
        // Stamped after the launch, not before: initializeBot force-stops the app, so only a socket
        // opened past this point belongs to the instance we just started.
        const launchedAt = Date.now();
        this.logger.log(
          `[RECONNECT] Bot ${botId} launched, waiting for WebSocket...`,
        );
        await this.waitForConnection(botId, launchedAt);

        this.logger.log(`[RECONNECT] Bot ${botId} successfully reconnected`);

        this.prisma.bot
          .findUnique({ where: { id: botId } })
          .then((b) => {
            if (!b) return;
            this.notificationService.queueBotNotification(
              b,
              "Successfully reconnected and back online.",
              VIP_SERVER_WEBHOOK,
              0x57f287,
            );
          })
          .catch(() => {});
      } finally {
        this.releaseLease(token);
      }
    } catch (error) {
      // A deferred restart (host busy), a disabled adb-remote (already alerted), or a force-cleared
      // launch-slot wait isn't this bot failing to recover — don't burn a reconnect attempt.
      if (
        error instanceof EmulatorRestartDeferredError ||
        error instanceof EmulatorRestartBusyError ||
        error instanceof AgentNotConfiguredError ||
        error instanceof AgentRestartUnavailableError ||
        error instanceof AdbRemoteDisabledError ||
        error instanceof LaunchSlotAbandonedError
      )
        return;
      // Superseded by a watchdog/restart force-clear — our late failure is meaningless: don't inflate
      // the newer attempt's count or surface an error for an attempt nothing is awaiting.
      if (this.reconnecting.get(botId) !== token) return;
      const current = this.reconnectAttempts.get(botId) ?? 0;
      this.reconnectAttempts.set(botId, current + 1);
      throw error;
    } finally {
      if (this.reconnecting.get(botId) === token)
        this.reconnecting.delete(botId);
      // publish() is fire-and-forget and cannot throw, so it can't displace an in-flight error here.
      this.botStateNotifier?.publish(botId);
    }
  }

  // `since` is the moment the relaunch finished. Without it a socket the old client reopened on its
  // own satisfies this on the first tick, so a forced restart reports success against the instance it
  // just killed rather than the one it started.
  private waitForConnection(botId: Bot["id"], since: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const interval = setInterval(() => {
        const connectedAt = this.connectedAt.get(botId);
        if (!this.activeBots.has(botId) || (connectedAt ?? 0) < since) return;
        clearInterval(interval);
        clearTimeout(timeout);
        resolve();
      }, 1000);

      const timeout = setTimeout(() => {
        clearInterval(interval);
        reject(
          new Error(
            `Bot ${botId} WebSocket connection timed out after ${BOT_CONNECTION_TIMEOUT_DURATION}ms`,
          ),
        );
      }, BOT_CONNECTION_TIMEOUT_DURATION);
    });
  }

  /**
   * Power-cycle a wedged emulator, guarded so two restarts never race on the same device and no
   * more than MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST run per host. If MuMu's adb-remote is off a
   * restart can't help, so we alert and skip rather than loop restarts that can never confirm.
   */
  private async powerCycleEmulator(bot: Bot): Promise<void> {
    const { ip, adbPort } = validateBotConnection(bot);
    const key = `${ip}:${adbPort}`;

    // Another restart already holds this device or the host's single cold-boot slot — defer without
    // penalising the bot; the next backoff cycle retries.
    if (this.restartingEmulators.has(key))
      throw new EmulatorRestartDeferredError();
    const active = this.hostRestartActive.get(ip) ?? 0;
    if (active >= MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST)
      throw new EmulatorRestartDeferredError();

    this.restartingEmulators.add(key);
    this.hostRestartActive.set(ip, active + 1);
    try {
      this.logger.warn(
        `[RESTART] Power-cycling emulator for bot ${bot.id} (${key})`,
      );
      await this.adbService.restartEmulator(ip, adbPort);
      // Charge the escalation only once the host has accepted the power-cycle. Counting it first
      // spent a credit even when the trigger was refused outright, and three of those retired the bot
      // to app-relaunch-only without it ever having been cold-booted.
      this.emulatorEscalations.set(
        bot.id,
        (this.emulatorEscalations.get(bot.id) ?? 0) + 1,
      );
      await this.adbService.waitForDeviceOnline(
        ip,
        adbPort,
        EMULATOR_RESTART_TIMEOUT_MS,
      );
      // The guest is new, so give it a clean run of attempts rather than power-cycling every retry
      this.reconnectAttempts.delete(bot.id);
      this.logger.log(`[RESTART] Emulator for bot ${bot.id} back online`);
    } catch (error) {
      if (error instanceof AdbRemoteDisabledError) {
        // A restart can't fix a disabled adb-remote — alert a human once, then propagate so the
        // reconnect loop stops retrying-as-failure without disabling the bot.
        if (!this.adbRemoteDisabledAlerted.has(bot.id)) {
          this.adbRemoteDisabledAlerted.add(bot.id);
          this.notificationService.sendDiscordNotification(
            [
              `**⚠️ ADB remote disabled** — ${bot.name} (${bot.id})`,
              `Emulator \`${key}\` has ADB remote turned off; auto-restart can't recover it. Re-enable ADB in the MuMu settings.`,
            ].join("\n"),
            VIP_SERVER_WEBHOOK,
          );
          this.logger.error(
            `[RESTART] ADB remote disabled on ${key}; manual fix needed`,
          );
        }
      }
      throw error;
    } finally {
      this.restartingEmulators.delete(key);
      this.hostRestartActive.set(
        ip,
        Math.max(0, (this.hostRestartActive.get(ip) ?? 1) - 1),
      );
    }
  }

  private async escalateEmulatorRestart(bot: Bot): Promise<void> {
    // Bare return, not a throw — stop cold-booting but let the cheap relaunch below keep trying
    const escalations = this.emulatorEscalations.get(bot.id) ?? 0;
    if (escalations >= MAX_EMULATOR_ESCALATIONS) {
      if (!this.escalationExhaustedAlerted.has(bot.id)) {
        this.escalationExhaustedAlerted.add(bot.id);
        this.notificationService.sendDiscordNotification(
          `**Emulator power-cycles exhausted** — ${bot.name} (${bot.id}) is still down after ${escalations} cold boots on ${bot.ip}. Open the host; the loop has stopped power-cycling it and is only relaunching the app now.`,
          VIP_SERVER_WEBHOOK,
        );
      }
      return;
    }

    await this.powerCycleEmulator(bot);
  }

  // An operator watched this one, so the escalation cap doesn't apply — the device and host ones do
  async restartEmulator(botId: Bot["id"]): Promise<void> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);

    await this.powerCycleEmulator(bot);
    this.emulatorEscalations.delete(botId);
    this.escalationExhaustedAlerted.delete(botId);
  }

  /**
   * Core reconnection logic
   * @param botId - The ID of the bot to reconnect
   * @returns True if the bot was successfully reconnected, false otherwise
   */
  private async initializeBot(
    bot: Bot,
    cookie: BotCookie["cookie"],
  ): Promise<void> {
    const attempts = this.reconnectAttempts.get(bot.id) || 0;
    this.logger.log(
      `Reconnecting bot ${bot.name} (attempt ${attempts}/${this.maxReconnectAttempts})`,
    );

    const { ip, adbPort, placeId, linkCode } = validateBotConnection(bot);

    // A screen-reading agent owns its emulator from the host it runs on: its own
    // launcher injects the cookie and joins the game. So the recovery is to
    // restart the agent and wait for its on_connect - every step below would
    // fight it, relaunching Roblox under a client it may be mid-trade in and
    // pushing Lua to put a second driver inside it.
    // Restarted ONLY for being on a different build than the one we ship. An agent whose version we
    // have not heard is never restarted: the map is in memory and filled on connect, so on a fresh
    // bot-API boot nothing is known and startAllBots restarts nobody. Without that rule every deploy
    // of this service would force-kill a fleet of healthy agents, some of them mid-trade.
    if (bot.driver === BotDriver.AGENT) {
      const target = process.env[AGENT_TARGET_VERSION_ENV]?.trim();
      const reported = this.reportedAgentVersion(bot.id);

      // No reported version means this process has never seen the agent connect, so there is no
      // evidence it is down rather than simply not started yet. That is what keeps a bot-API boot
      // safe: startAllBots reconnects every enabled bot with the map empty, and restarting on that
      // would force-kill a fleet of healthy agents. The map is filled on connect and never cleared,
      // so it is exactly "we have seen this agent alive".
      if (!reported) return;

      // Two reasons to reach in, and they earn different urgency. A stale build is a deployment and
      // goes at once. A crash is recovered only after a cycle: the host's own task retries it
      // (RestartCount), and the agent needs up to LOBBY_WAIT_S before it even opens its socket, so
      // restarting on the first missed beat kills one that was about to come back.
      const stale = Boolean(target) && reported !== target;
      if (!stale && attempts + 1 < AGENT_RESTART_ON_ATTEMPT) return;

      // A dropped socket does not mean a dead agent: the trade FSM keeps driving the screen with the
      // bus down. Between the commit tap and the claim the journal entry is still `pending`, and a
      // pending entry is never auto-credited - so killing the process there moves the user's items
      // with nothing that will pay them. The leg outlives the socket, so the DB is what to ask.
      const holding = await this.prisma.botTrade.count({
        where: { botId: bot.id, status: BotTradeStatus.IN_PROGRESS },
      });
      if (holding > 0) {
        this.logger.warn(
          `[RECONNECT] Bot ${bot.name} is stale but still holds ${holding} leg(s) - not restarting its agent`,
        );
        return;
      }

      this.logger.warn(
        stale
          ? `[RECONNECT] Bot ${bot.name} runs ${reported}, target ${target} - restarting its agent`
          : `[RECONNECT] Bot ${bot.name} has not come back on attempt ${attempts + 1} - restarting its agent`,
      );
      await this.adbService.restartAgent(bot.ip, bot.name);
      return;
    }

    // From the 3rd attempt, power-cycle the guest regardless of adb — a crash-looping app keeps adb
    // reachable, so an app-only relaunch never clears it and a reachability check alone would skip it.
    if (attempts + 1 >= EMULATOR_REBOOT_ON_ATTEMPT) {
      await this.escalateEmulatorRestart(bot);
    }

    await this.adbService.connectToDevice(ip, adbPort);

    try {
      await this.adbService.injectCookie(ip, adbPort, cookie);
    } catch {
      this.logger.warn(
        `Cookie injection failed for bot ${bot.name}, proceeding anyway`,
      );
    }

    await this.adbService.launchRoblox(ip, adbPort, placeId, linkCode);

    await this.adbService.pushLuaScript(ip, adbPort, bot.lobbyOwner);
  }

  // Tries each in turn: injecting a refused cookie strands the bot on every future reconnect too
  private async getValidatedCookie(bot: Bot): Promise<BotCookie["cookie"]> {
    const cookies = await this.prisma.botCookie.findMany({
      where: { botId: bot.id },
      select: { cookie: true },
      orderBy: { id: "asc" },
    });

    if (cookies.length === 0) {
      this.notificationService.sendDiscordNotification(
        `**Bot Cookie Missing** — ${bot.name} (${bot.id}) has no cookie in the database.`,
        VIP_SERVER_WEBHOOK,
      );
      throw new Error(`No cookie found for bot ${bot.name}`);
    }

    for (const { cookie } of cookies) {
      try {
        await this.roblox.getAuthenticatedUser(cookie);
        return cookie;
      } catch (error) {
        // Anything but a refusal says nothing about this cookie — walking on would mark them all dead
        if (classifyRobloxFailure(error) !== "rejected") throw error;
        this.logger.warn(
          `Roblox refused a cookie for bot ${bot.name}, trying the next one`,
        );
      }
    }

    this.notificationService.sendDiscordNotification(
      [
        `**Every Cookie Refused** — ${bot.name} (${bot.id})`,
        `- Roblox rejected all ${cookies.length} on file. Paste a fresh one in botops.`,
      ].join("\n"),
      VIP_SERVER_WEBHOOK,
    );
    throw new Error(`Roblox refused every cookie on file for bot ${bot.name}`);
  }

  /**
   * The trade bots this lobby owner serves. A trade bot joins the owner's VIP server and inherits
   * its link code, so a shared link code IS the pairing — a null one matches nothing, so an owner
   * without a link code has no members.
   */
  /**
   * The lobby owner that hosts this bot's server, by shared link code.
   *
   * A screen-reading bot cannot read another player's inventory — nothing on
   * screen shows it. Its lobby owner runs an executor in the same server and
   * can, so inventory questions about a player are asked there.
   */
  async getLobbyOwnerFor(botId: Bot["id"]): Promise<Bot["id"] | null> {
    const bot = await this.prisma.bot.findUnique({
      where: { id: botId },
      select: { linkCode: true },
    });
    if (!bot?.linkCode) return null;

    const owner = await this.prisma.bot.findFirst({
      where: { lobbyOwner: true, enabled: true, linkCode: bot.linkCode },
      select: { id: true },
    });
    return owner?.id ?? null;
  }

  /**
   * The Roblox username the bot's own stock is looked up under.
   *
   * A screen-reading bot's stock is read by its lobby owner, as an ordinary
   * player in the same server, so the read needs a name rather than a bot id.
   */
  async getBotName(botId: Bot["id"]): Promise<Bot["name"]> {
    const bot = await this.prisma.bot.findUnique({
      where: { id: botId },
      select: { name: true },
    });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    return bot.name;
  }

  /**
   * Whether this bot reads the screen instead of running an executor.
   *
   * Asked wherever a code path needs an executor-only action. Inferring it from
   * a missing inventory baseline is what broke completion settlement: the
   * baseline started arriving from the lobby owner, the inference went false,
   * and the agent was routed into a read it cannot perform.
   */
  async isScreenReader(botId: Bot["id"]): Promise<boolean> {
    const bot = await this.prisma.bot.findUnique({
      where: { id: botId },
      select: { driver: true },
    });
    return bot?.driver === BotDriver.AGENT;
  }

  async getTradeBotIds(lobbyOwnerId: Bot["id"]): Promise<Set<Bot["id"]>> {
    const owner = await this.prisma.bot.findUnique({
      where: { id: lobbyOwnerId },
      select: { linkCode: true },
    });
    if (!owner?.linkCode) return new Set();

    // Parked bots keep the linkCode of whatever server they last held, so they
    // match the pairing without being dispatchable.
    const tradeBots = await this.prisma.bot.findMany({
      where: { lobbyOwner: false, enabled: true, linkCode: owner.linkCode },
      select: { id: true },
    });
    return new Set(tradeBots.map((tradeBot) => tradeBot.id));
  }

  async resetVipServer(
    botId: Bot["id"],
  ): Promise<{ joinCode: NonNullable<Bot["linkCode"]> }> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    const cookie = await this.getValidatedCookie(bot);
    return this.vipServerService.resetForBot(bot, cookie);
  }
}
