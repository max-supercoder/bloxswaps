import { execFile } from "node:child_process";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Bot, BotCookie } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ADB_COMMAND_TIMEOUT_MS,
  AGENT_RESTART_WRAPPER_PATH,
  EMULATOR_RESTART_WRAPPER_PATH,
  EMULATOR_SSH_TIMEOUT_MS,
} from "../../constants/bot.constants";
import { SETTLEMENT_JOURNAL_DEVICE_DIR } from "../../constants/trade.constants";
import type { SettlementCorruptMessage } from "../websocket/schemas";
import { LuaConfigService } from "./lua-config.service";

// Thrown when the emulator's MuMu adb-remote setting is off - a power-cycle can't restore adb, so
// the caller alerts a human instead of looping restarts that can never confirm over adb.
export class AdbRemoteDisabledError extends Error {}

// The host's restart task is a singleton, so it refuses while another instance is mid power-cycle
export class EmulatorRestartBusyError extends Error {}

// The host has no agent task for this bot. Only a roster push fixes it, so retrying is pointless
// and counting it a failed attempt would disable a bot for a mistake it did not make.
export class AgentNotConfiguredError extends Error {}

// The agent task never started - an interactive task cannot run with nobody logged on, and schtasks
// reports success anyway. A host fault, not this bot's, so it must not be scored against it.
export class AgentRestartUnavailableError extends Error {}

/**
 * Service for handling ADB operations to reconnect bots
 */
@Injectable()
export class AdbService {
  private readonly logger = new Logger(AdbService.name);
  private readonly adbPath: string;
  private readonly luaBasePath: string;
  private readonly sshPath: string;
  private readonly scpPath: string;
  private readonly sshUser: string;
  private readonly sshKeyPath: string;
  // Serialize all ADB ops per device so a manual restart and an auto-reconnect
  // can't interleave force-stop/launch/inject against the same emulator
  private readonly deviceLocks = new Map<string, Promise<unknown>>();

  private withDeviceLock<T>(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    fn: () => Promise<T>,
  ): Promise<T> {
    const key = `${ip}:${adbPort}`;
    const prev = this.deviceLocks.get(key) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    this.deviceLocks.set(
      key,
      run.catch(() => {}),
    );
    return run;
  }

  constructor(
    private readonly configService: ConfigService,
    private readonly luaConfigService: LuaConfigService,
  ) {
    this.adbPath = this.configService.get<string>("ADB_PATH", "adb");
    this.luaBasePath = join(process.cwd(), "lua");
    this.sshPath = this.configService.get<string>("SSH_PATH", "ssh");
    this.scpPath = this.configService.get<string>("SCP_PATH", "scp");
    this.sshUser = this.configService.get<string>(
      "EMULATOR_SSH_USER",
      "Administrator",
    );
    this.sshKeyPath = this.configService.get<string>(
      "EMULATOR_SSH_KEY_PATH",
      "",
    );
  }

  /**
   * Execute an ADB command
   * @param command The ADB command to execute
   * @returns The command output
   */
  private async executeAdbCommand(
    command: string,
    timeout?: number,
  ): Promise<string> {
    try {
      const args =
        command
          .match(/(?:[^\s"]+|"[^"]*")+/g)
          ?.map((a) => a.replace(/^"|"$/g, "")) ?? [];

      const { stdout } = await promisify(execFile)(this.adbPath, args, {
        env: { ...process.env, MSYS_NO_PATHCONV: "1" },
        windowsHide: true,
        timeout,
      });

      return stdout.trim();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`ADB command error: ${message}`);
      throw error;
    }
  }

  /**
   * Read a settlement journal file straight off the device.
   *
   * Pulling the raw bytes over ADB beats asking the Lua to ship them: a file torn badly enough to
   * fail the executor's own readfile still reads fine here, and that is exactly the file a human
   * needs to see.
   */
  async readSettlementJournalFile(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    file: SettlementCorruptMessage["file"],
  ): Promise<string> {
    // The name comes off the device, so keep it to a bare filename — never let it walk the path.
    // A dot-only name passes the character class but IS the path walk, so reject it explicitly.
    if (!/^[\w.-]+$/.test(file) || file === "." || file === "..")
      throw new Error(
        `Refusing to read journal file with unsafe name: ${file}`,
      );

    // connectToDevice takes the device lock itself and the lock is not reentrant, so it has to run
    // outside the lock this cat holds — wrapping both together deadlocks the chain.
    await this.connectToDevice(ip, adbPort);

    // Bounded because this one runs off an alert, not a bot lifecycle step: a wedged emulator must
    // not hold the device lock and stall the reconnect that would fix it.
    return this.withDeviceLock(ip, adbPort, () =>
      this.executeAdbCommand(
        `-s ${ip}:${adbPort} exec-out cat ${SETTLEMENT_JOURNAL_DEVICE_DIR}/${file}`,
        ADB_COMMAND_TIMEOUT_MS,
      ),
    );
  }

  /**
   * Connect to a device using ADB, or verify connection if already connected.
   * @param ip The IP address of the device
   * @param adbPort The adb port to connect to
   * @param timeout Optional per-command cap — only the operator-facing probe sets it, so bot
   * lifecycle calls keep waiting out a slow cross-internet round trip (see ADB_COMMAND_TIMEOUT_MS)
   */
  async connectToDevice(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    timeout?: number,
  ): Promise<void> {
    return this.withDeviceLock(ip, adbPort, async () => {
      // Only the "device" state counts as reachable — an offline/unauthorized entry still lists
      // ip:port, so a substring match would pass a wedged guest and skip the restart escalation.
      const isOnline = (devices: string) =>
        devices.split("\n").some((line) => {
          const [endpoint, state] = line.trim().split(/\s+/);
          return endpoint === `${ip}:${adbPort}` && state === "device";
        });

      if (isOnline(await this.executeAdbCommand("devices", timeout))) return;

      await this.executeAdbCommand(`connect ${ip}:${adbPort}`, timeout);

      if (!isOnline(await this.executeAdbCommand("devices", timeout)))
        throw new Error(`Failed to connect to ADB device ${ip}:${adbPort}`);
    });
  }

  /** Run a command on the emulator host over SSH. Shared with EmulatorService, which drives the
   * host-side MuMu scripts the same way restartEmulator drives the restart wrapper. */
  async executeSshCommand(
    ip: Bot["ip"],
    remoteArgs: string[],
  ): Promise<string> {
    if (!this.sshKeyPath)
      throw new Error(
        "EMULATOR_SSH_KEY_PATH not configured; cannot reach emulator host",
      );

    // ssh concatenates the remote args into one string for the host's shell, so any arg with a space
    // (e.g. a wrapper path under "C:\Program Files\") must be quoted or the remote shell splits it.
    const quotedRemoteArgs = remoteArgs.map((arg) =>
      /\s/.test(arg) ? `"${arg}"` : arg,
    );

    const { stdout } = await promisify(execFile)(
      this.sshPath,
      [
        "-i",
        this.sshKeyPath,
        "-o",
        "BatchMode=yes",
        // Strict host-key check — the emulator hosts' keys are pre-provisioned in the bot host's
        // known_hosts (setup step), so a first-connect MITM can't be silently trusted.
        "-o",
        "StrictHostKeyChecking=yes",
        "-o",
        "ConnectTimeout=15",
        `${this.sshUser}@${ip}`,
        ...quotedRemoteArgs,
      ],
      { windowsHide: true, timeout: EMULATOR_SSH_TIMEOUT_MS },
    );
    return stdout.trim();
  }

  /**
   * Power-cycle the emulator hosting this device via the host-side wrapper (SSH). The wrapper checks
   * MuMu's adb-remote setting first: if it's off, a restart can't restore adb, so this throws
   * AdbRemoteDisabledError for the caller to alert on rather than looping. Not an adb op, so it does
   * not take the device lock — the caller (BotService) guards against racing restarts per device.
   */
  async restartEmulator(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
  ): Promise<void> {
    const output = await this.executeSshCommand(ip, [
      "powershell",
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      EMULATOR_RESTART_WRAPPER_PATH,
      "-AdbPort",
      String(adbPort),
    ]);
    if (output.includes("ADB_REMOTE_DISABLED"))
      throw new AdbRemoteDisabledError(
        `ADB remote is disabled on emulator ${ip}:${adbPort}`,
      );
    // Nothing was restarted, so the caller must not charge this bot for a cold boot that never ran
    if (output.includes("RESTART_TASK_BUSY"))
      throw new EmulatorRestartBusyError(
        `${ip} is already power-cycling another emulator, so ${adbPort} was not restarted`,
      );
    this.logger.warn(`Emulator power-cycle triggered for ${ip}:${adbPort}`);
  }

  /**
   * Copy a local file onto an emulator host, over the same key as executeSshCommand.
   *
   * scp rather than echoing the contents through a remote command: the roster carries an auth
   * token, and a command line is world-readable through WMI on the far side.
   */
  async uploadToHost(
    ip: Bot["ip"],
    localPath: string,
    remotePath: string,
  ): Promise<void> {
    if (!this.sshKeyPath)
      throw new Error(
        "EMULATOR_SSH_KEY_PATH not configured; cannot reach emulator host",
      );

    await promisify(execFile)(
      this.scpPath,
      [
        "-i",
        this.sshKeyPath,
        "-o",
        "BatchMode=yes",
        "-o",
        "StrictHostKeyChecking=yes",
        "-o",
        "ConnectTimeout=15",
        localPath,
        `${this.sshUser}@${ip}:${remotePath}`,
      ],
      { windowsHide: true, timeout: EMULATOR_SSH_TIMEOUT_MS },
    );
  }

  /**
   * Restart one bot's screen-trading agent on its host.
   *
   * Only the agent process: the emulator and the game are left alone, because the agent's own
   * launcher injects the cookie and joins. Throws AgentNotConfiguredError when the host has no task
   * for this bot, which no amount of retrying can fix.
   */
  async restartAgent(ip: Bot["ip"], botName: Bot["name"]): Promise<void> {
    const output = await this.executeSshCommand(ip, [
      "powershell",
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      AGENT_RESTART_WRAPPER_PATH,
      "-BotName",
      botName,
    ]);
    if (output.includes("AGENT_NOT_CONFIGURED"))
      throw new AgentNotConfiguredError(
        `${ip} has no agent task for ${botName} - push a roster and run register-agents.ps1`,
      );
    // The task never reached Running. Most likely nobody is logged on to the host, which is a host
    // fault rather than this bot's, so the caller must not charge it a failed attempt.
    if (output.includes("TIMEOUT_WAITING_FOR_TASK"))
      throw new AgentRestartUnavailableError(
        `${ip} did not start the agent task for ${botName} - is anyone logged on?`,
      );
    if (!output.includes("OK"))
      throw new Error(
        `Agent restart for ${botName} on ${ip} failed: ${output}`,
      );
    this.logger.warn(`Agent restart triggered for ${botName} on ${ip}`);
  }

  /**
   * Poll `adb connect` until the device is back online after a restart, or throw on timeout. Uses
   * raw executeAdbCommand (not connectToDevice) so it doesn't re-take the non-reentrant device lock.
   */
  async waitForDeviceOnline(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    timeoutMs: number,
  ): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      // Cap the sleep and each adb call to the time left so the wait honours `timeoutMs` exactly
      // (including sub-5s values) instead of overshooting by a whole poll interval.
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(5000, deadline - Date.now())),
      );
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const cmdTimeout = Math.min(ADB_COMMAND_TIMEOUT_MS, remaining);
      try {
        await this.executeAdbCommand(`connect ${ip}:${adbPort}`, cmdTimeout);
        const devices = await this.executeAdbCommand("devices", cmdTimeout);
        if (
          devices
            .split("\n")
            .some(
              (line) =>
                line.startsWith(`${ip}:${adbPort}`) && line.includes("device"),
            )
        )
          return;
      } catch {
        // still rebooting — keep polling
      }
    }
    throw new Error(
      `Emulator ${ip}:${adbPort} did not come online within ${timeoutMs}ms`,
    );
  }

  /**
   * Launch Roblox with the specified place ID and link code
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   * @param placeId The Roblox place ID
   * @param linkCode The link code for joining the game
   */
  async launchRoblox(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    placeId: NonNullable<Bot["placeId"]>,
    linkCode: NonNullable<Bot["linkCode"]>,
  ): Promise<void> {
    return this.withDeviceLock(ip, adbPort, async () => {
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell am force-stop com.roblox.client`,
      );

      await new Promise((resolve) => setTimeout(resolve, 3000));

      // The & must reach the device shell escaped. executeAdbCommand strips the
      // surrounding quotes before execFile, so adb passes the raw URL through and
      // an unescaped & splits the command there: the linkCode is dropped and the
      // remainder is run as a second command ("/system/bin/sh: -p: inaccessible").
      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${linkCode}"`;
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell am start -a android.intent.action.VIEW -d ${fullLink} -p com.roblox.client`,
      );
    });
  }

  /**
   * Inject a Roblox cookie into the device's WebView cookie database via ADB + SQLite
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   * @param cookie The .ROBLOSECURITY cookie value
   */
  async injectCookie(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    cookie: BotCookie["cookie"],
  ): Promise<void> {
    return this.withDeviceLock(ip, adbPort, async () => {
      const COOKIE_DB =
        "/data/data/com.roblox.client/app_webview/Default/Cookies";

      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell am force-stop com.roblox.client`,
      );

      // Restart adbd as root so we can access app-private storage without su
      try {
        await this.executeAdbCommand(`-s ${ip}:${adbPort} root`);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      } catch {
        this.logger.warn(
          `adb root not available for ${ip}:${adbPort}, continuing without it`,
        );
      }

      // Probe schema — .schema has no special chars so no quoting issues
      const schemaOutput = await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell sqlite3 ${COOKIE_DB} .schema`,
      );
      const hasLastUpdate = schemaOutput.includes("last_update_utc");

      const now = BigInt(Date.now()) * 10000n + 11644473600000000n;
      const expires = now + 31536000000000n;
      const escaped = cookie.replace(/'/g, "''");

      const cols = hasLastUpdate
        ? "creation_utc,host_key,top_frame_site_key,name,value,encrypted_value,path,expires_utc,is_secure,is_httponly,last_access_utc,has_expires,is_persistent,priority,samesite,source_scheme,source_port,is_same_party,last_update_utc"
        : "creation_utc,host_key,top_frame_site_key,name,value,encrypted_value,path,expires_utc,is_secure,is_httponly,last_access_utc,has_expires,is_persistent,priority,samesite,source_scheme,source_port,is_same_party";
      const vals = hasLastUpdate
        ? `${now},'.roblox.com','','.ROBLOSECURITY','${escaped}',X'','/',${expires},1,1,${now},1,1,1,-1,2,443,0,${now}`
        : `${now},'.roblox.com','','.ROBLOSECURITY','${escaped}',X'','/',${expires},1,1,${now},1,1,1,-1,2,443,0`;

      const sql = [
        `DELETE FROM cookies WHERE name='.ROBLOSECURITY';`,
        `INSERT INTO cookies (${cols})`,
        `VALUES (${vals});`,
      ].join("\n");

      const sh = [
        "#!/bin/sh",
        `sqlite3 '${COOKIE_DB}' < /sdcard/_inject.sql`,
        `chown $(stat -c %u:%g /data/data/com.roblox.client) '${COOKIE_DB}'`,
        "rm -f /sdcard/_inject.sql /sdcard/_run.sh",
      ].join("\n");

      const safeIp = ip.replace(/\./g, "_");
      const localSql = join(tmpdir(), `_inject_${safeIp}_${adbPort}.sql`);
      const localSh = join(tmpdir(), `_run_${safeIp}_${adbPort}.sh`);

      await writeFile(localSql, sql);
      await writeFile(localSh, sh);

      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${localSql}" /sdcard/_inject.sql`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${localSh}" /sdcard/_run.sh`,
      );

      await unlink(localSql);
      await unlink(localSh);

      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell sh /sdcard/_run.sh`,
      );

      this.logger.log(`Cookie injected for ${ip}:${adbPort}`);
    });
  }

  /**
   * Push Lua script to the device
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   */
  async pushLuaScript(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
    lobbyOwner: Bot["lobbyOwner"],
  ): Promise<void> {
    return this.withDeviceLock(ip, adbPort, async () => {
      // Inject config before pushing
      const configScript = this.luaConfigService.getBotConfig(lobbyOwner);

      // Per-device filename: the device lock does not serialise two bots writing
      // this staging file, and their configs now differ by role.
      const configFile = join(this.luaBasePath, `config.${ip}.${adbPort}.lua`);
      await writeFile(configFile, configScript);

      // Push modular bot files
      const websocketModule = join(
        this.luaBasePath,
        "games/MM2/modules/websocket.luau",
      );
      const tradeHandlerModule = join(
        this.luaBasePath,
        "games/MM2/modules/tradeHandler.luau",
      );
      const playerEventsModule = join(
        this.luaBasePath,
        "games/MM2/modules/playerEvents.luau",
      );
      const botActionsModule = join(
        this.luaBasePath,
        "games/MM2/modules/botActions.luau",
      );
      const disconnectWatcherModule = join(
        this.luaBasePath,
        "games/MM2/modules/disconnectWatcher.luau",
      );
      const debugHooksModule = join(
        this.luaBasePath,
        "games/MM2/modules/debugHooks.luau",
      );
      const settlementJournalModule = join(
        this.luaBasePath,
        "games/MM2/modules/settlementJournal.luau",
      );
      const mainScript = join(this.luaBasePath, "games/MM2/index.luau");

      const DEST = "/storage/emulated/0/Delta/Autoexecute";
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${configFile}" ${DEST}/config.lua`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${websocketModule}" ${DEST}/websocket.luau`,
      );
      // Pushed to both roles despite the name: the lobby actions get_user_inventory
      // and get_inventory_quantities are implemented through this module's
      // getUserInventoryFromGame. index.luau still withholds the trade bootstrap
      // from a lobby bot, so the module loads without wiring any trade handling.
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${tradeHandlerModule}" ${DEST}/tradeHandler.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${playerEventsModule}" ${DEST}/playerEvents.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${botActionsModule}" ${DEST}/botActions.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${disconnectWatcherModule}" ${DEST}/disconnectWatcher.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${debugHooksModule}" ${DEST}/debugHooks.luau`,
      );
      if (!lobbyOwner)
        await this.executeAdbCommand(
          `-s ${ip}:${adbPort} push "${settlementJournalModule}" ${DEST}/settlementJournal.luau`,
        );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${mainScript}" ${DEST}/index.luau`,
      );
    });
  }
}
