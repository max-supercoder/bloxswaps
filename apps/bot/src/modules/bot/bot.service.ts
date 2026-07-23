import { type Bot, type BotCookie, BotTradeStatus } from "@bloxswaps/database";
import { PrismaService, RedisService } from "@bloxswaps/nest";
import { PRESENCE_TYPE, RobloxClient } from "@bloxswaps/roblox";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import type { BotWebSocket } from "../../common/types/connection.types";
import {
  BOT_CONNECTION_TIMEOUT_DURATION,
  EMULATOR_REBOOT_ON_ATTEMPT,
  EMULATOR_RESTART_TIMEOUT_MS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  RECONNECT_STABLE_WINDOW_MS,
  RECONNECT_STUCK_TIMEOUT_MS,
} from "../../constants/bot.constants";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { validateBotConnection } from "../../schemas/bot/bot.schema";
import { NotificationService } from "../notification/notification.service";
import type { SettlementCorruptMessage } from "../websocket/schemas";
import { AdbRemoteDisabledError, AdbService } from "./adb.service";
import { MessagingService } from "./messaging.service";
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
  private readonly lastReconnectTime = new Map<Bot["id"], number>();
  // When each bot's socket last registered — a drop within RECONNECT_STABLE_WINDOW_MS is scored a flap.
  private readonly connectedAt = new Map<Bot["id"], number>();

  // Bots already alerted as not-in-game, so the presence check doesn't re-alert them every tick.
  private readonly presenceDownAlerted = new Set<Bot["id"]>();

  // Skip a presence check while the previous one is still running (a slow tick can outlast the interval).
  private presenceCheckInFlight = false;

  private liveSyncChain: Promise<void> = Promise.resolve();

  // Per-host launch stagger: in-flight launch count + reconnects queued for a slot
  private readonly hostLaunchActive = new Map<Bot["ip"], number>();
  private readonly hostLaunchWaiters = new Map<Bot["ip"], Array<() => void>>();

  // Emulator power-cycle guards: never race two restarts on the same device (keyed ip:adbPort), and
  // cap concurrent cold-boots per host since booting several Android guests at once thrashes it.
  private readonly restartingEmulators = new Set<string>();
  private readonly hostRestartActive = new Map<Bot["ip"], number>();

  // Bots already alerted that their emulator's adb-remote is off, so a human is pinged once rather
  // than every reconnect cycle. Cleared when the bot successfully reconnects.
  private readonly adbRemoteDisabledAlerted = new Set<Bot["id"]>();

  // Configuration
  private readonly maxReconnectAttempts = 5;
  private readonly reconnectDelay = 30000; // 30 seconds between reconnect attempts
  private readonly checkIntervalMs = 10000; // 10s between periodic checks (reconnect + presence liveness)
  // Max concurrent Roblox launches per host so simultaneous reconnects don't thrash the GPU
  private readonly maxConcurrentLaunchesPerHost = 5;

  private checkIntervalRef: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly adbService: AdbService,
    private readonly messagingService: MessagingService,
    private readonly notificationService: NotificationService,
    private readonly vipServerService: VipServerService,
    private readonly redis: RedisService,
    private readonly roblox: RobloxClient,
  ) {}

  async onModuleInit(): Promise<void> {
    this.startPeriodicCheck();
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
   * Public accessor for messaging service
   */
  get messaging(): MessagingService {
    return this.messagingService;
  }

  /**
   * Get the active bots map
   */
  getActiveBots(): Map<Bot["id"], BotWebSocket> {
    return this.activeBots;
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

    // Clear reconnection state
    this.reconnecting.delete(botId);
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
        if (this.activeBots.get(botId) === ws)
          this.reconnectAttempts.delete(botId);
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
        this.notificationService.sendBotNotification(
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
      .then(() => this.redis.setBotsLive(snapshot, BOTS_LIVE_TTL_SECONDS))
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
        // Skip if already connected
        if (this.activeBots.has(bot.id)) continue;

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
          this.reconnecting.delete(bot.id);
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

        if (type === PRESENCE_TYPE.InGame) {
          // Recovered — clear the flag, and announce it only if we'd alerted this bot as down.
          if (this.presenceDownAlerted.delete(bot.id))
            void this.notificationService.sendDiscordNotification(
              `**✅ Bot back in-game**\n**Bot:** ${bot.name} (${bot.id})`,
              VIP_SERVER_WEBHOOK,
            );
          continue;
        }

        // The reconnect loop already owns bots it's relaunching — don't double-alert those.
        if (this.reconnecting.has(bot.id)) continue;
        if (this.presenceDownAlerted.has(bot.id)) continue;

        this.presenceDownAlerted.add(bot.id);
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
    this.reconnecting.delete(botId);
    this.reconnectAttempts.delete(botId);
    this.lastReconnectTime.delete(botId);
    this.connectedAt.delete(botId);
    this.logger.log(`[BOT_MANAGER] Cleared reconnect state for bot ${botId}`);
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
    this.lastReconnectTime.delete(botId);
    this.connectedAt.delete(botId);
    this.reconnecting.delete(botId);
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

  private acquireLaunchSlot(host: Bot["ip"]): Promise<void> {
    const active = this.hostLaunchActive.get(host) ?? 0;
    if (active < this.maxConcurrentLaunchesPerHost) {
      this.hostLaunchActive.set(host, active + 1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const waiters = this.hostLaunchWaiters.get(host) ?? [];
      waiters.push(resolve);
      this.hostLaunchWaiters.set(host, waiters);
    });
  }

  // Hand the slot to the next queued reconnect if one is waiting, else free it
  private releaseLaunchSlot(host: Bot["ip"]): void {
    const next = this.hostLaunchWaiters.get(host)?.shift();
    if (next) {
      next();
      return;
    }
    const active = this.hostLaunchActive.get(host) ?? 1;
    this.hostLaunchActive.set(host, Math.max(0, active - 1));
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

    try {
      this.logger.log(
        `[RECONNECT] Starting attempt for bot ${botId} (${attempts + 1}/${this.maxReconnectAttempts})`,
      );

      const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
      if (!bot) throw new Error(`Bot ${botId} not found in database`);
      if (!bot.ip) throw new Error(`Bot ${botId} has no ip configured`);

      // Cap concurrent launches per host so reconnect storms don't thrash the GPU
      await this.acquireLaunchSlot(bot.ip);
      try {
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
        // ensureJoinableForBot resets only when it's disabled or full without the bot in it.
        if (bot.lobbyOwner) {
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

        await this.initializeBot(bot, cookie);
        this.logger.log(
          `[RECONNECT] Bot ${botId} launched, waiting for WebSocket...`,
        );
        await this.waitForConnection(botId);

        this.logger.log(`[RECONNECT] Bot ${botId} successfully reconnected`);

        this.prisma.bot
          .findUnique({ where: { id: botId } })
          .then((b) => {
            if (!b) return;
            this.notificationService.sendBotNotification(
              b,
              "Successfully reconnected and back online.",
              VIP_SERVER_WEBHOOK,
              0x57f287,
            );
          })
          .catch(() => {});
      } finally {
        this.releaseLaunchSlot(bot.ip);
      }
    } catch (error) {
      // A deferred restart (host busy) or a disabled adb-remote (already alerted) isn't this bot
      // failing to recover — don't burn a reconnect attempt; the next backoff cycle retries.
      if (
        error instanceof EmulatorRestartDeferredError ||
        error instanceof AdbRemoteDisabledError
      )
        return;
      // Only bump the count if we still own the lock — a watchdog/restart may have force-cleared us
      // and handed the bot to a newer attempt, whose count our late failure must not inflate.
      if (this.reconnecting.get(botId) === token) {
        const current = this.reconnectAttempts.get(botId) ?? 0;
        this.reconnectAttempts.set(botId, current + 1);
      }
      throw error;
    } finally {
      if (this.reconnecting.get(botId) === token)
        this.reconnecting.delete(botId);
    }
  }

  private waitForConnection(botId: Bot["id"]): Promise<void> {
    return new Promise((resolve, reject) => {
      const interval = setInterval(() => {
        if (!this.activeBots.has(botId)) return;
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
  private async escalateEmulatorRestart(bot: Bot): Promise<void> {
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
      await this.adbService.waitForDeviceOnline(
        ip,
        adbPort,
        EMULATOR_RESTART_TIMEOUT_MS,
      );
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

    // From the 3rd attempt on, power-cycle the guest regardless of adb — a crash-looping app keeps adb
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

    await this.adbService.pushLuaScript(ip, adbPort);
  }

  private async getBotCookie(bot: Bot): Promise<BotCookie["cookie"]> {
    const cookies = await this.prisma.botCookie.findMany({
      where: { botId: bot.id },
      select: { cookie: true },
    });
    const cookie = cookies[0]?.cookie;
    if (!cookie) {
      this.notificationService.sendDiscordNotification(
        `**Bot Cookie Missing** — ${bot.name} (${bot.id}) has no cookie in the database.`,
        VIP_SERVER_WEBHOOK,
      );
      throw new Error(`No cookie found for bot ${bot.name}`);
    }
    return cookie;
  }

  private async getValidatedCookie(bot: Bot): Promise<BotCookie["cookie"]> {
    const cookie = await this.getBotCookie(bot);
    const cookieValid = await this.validateCookie(cookie, bot.name, bot.id);
    if (!cookieValid)
      throw new Error(`Cookie expired or invalid for bot ${bot.name}`);
    return cookie;
  }

  async resetVipServer(
    botId: Bot["id"],
  ): Promise<{ joinCode: NonNullable<Bot["linkCode"]> }> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    const cookie = await this.getBotCookie(bot);
    return this.vipServerService.resetForBot(bot, cookie);
  }

  private async validateCookie(
    cookie: BotCookie["cookie"],
    botName: Bot["name"],
    botId: Bot["id"],
  ): Promise<boolean> {
    try {
      await this.roblox.getAuthenticatedUser(cookie);
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Cookie validation failed for bot ${botName}: ${errorMessage}`,
      );
      this.notificationService.sendDiscordNotification(
        [
          `**Bot Cookie Expired/Invalid** — ${botName} (${botId})`,
          `- **Error:** ${errorMessage}`,
        ].join("\n"),
        VIP_SERVER_WEBHOOK,
      );
      return false;
    }
  }
}
