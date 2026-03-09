import { execFile } from "node:child_process";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LuaConfigService } from "./lua-config.service";

/**
 * Service for handling ADB operations to reconnect bots
 */
@Injectable()
export class AdbService {
  private readonly logger = new Logger(AdbService.name);
  private readonly adbPath: string;
  private readonly luaBasePath: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly luaConfigService: LuaConfigService,
  ) {
    this.adbPath = this.configService.get<string>("ADB_PATH", "adb");
    this.luaBasePath = join(process.cwd(), "lua");
  }

  /**
   * Execute an ADB command
   * @param command The ADB command to execute
   * @returns The command output
   */
  private async executeAdbCommand(command: string): Promise<string> {
    try {
      const args =
        command
          .match(/(?:[^\s"]+|"[^"]*")+/g)
          ?.map((a) => a.replace(/^"|"$/g, "")) ?? [];

      const { stdout } = await promisify(execFile)(this.adbPath, args, {
        env: { ...process.env, MSYS_NO_PATHCONV: "1" },
        windowsHide: true,
      });

      return stdout.trim();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`ADB command error: ${message}`);
      throw error;
    }
  }

  /**
   * Connect to a device using ADB, or verify connection if already connected.
   * Returns true if connection is successful.
   * @param ip The IP address of the device
   * @param adbPort The adb port to connect to
   */
  async connectToDevice(ip: string, adbPort: number): Promise<boolean> {
    try {
      // Check if already connected
      const devices = await this.executeAdbCommand("devices");

      const isConnected = devices
        .split("\n")
        .some(
          (line) =>
            line.startsWith(`${ip}:${adbPort}`) && line.includes("device"),
        );
      if (isConnected) return true;

      // Not connected, try to connect
      await this.executeAdbCommand(`connect ${ip}:${adbPort}`);

      // Verify connection was successful
      const result = await this.executeAdbCommand("devices");
      return result.includes(`${ip}:${adbPort}`);
    } catch (error) {
      this.logger.error(
        `Failed to connect to device on ${ip}:${adbPort}:`,
        error,
      );
      return false;
    }
  }

  /**
   * Launch Roblox with the specified place ID and link code
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   * @param placeId The Roblox place ID
   * @param linkCode The link code for joining the game
   * @returns True if the launch was successful
   */
  async launchRoblox(
    ip: string,
    adbPort: number,
    placeId: string,
    linkCode: string,
  ): Promise<boolean> {
    try {
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell am force-stop com.roblox.client`,
      );

      await new Promise((resolve) => setTimeout(resolve, 3000));

      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${linkCode}"`;
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} shell am start -a android.intent.action.VIEW -d ${fullLink}`,
      );

      return true;
    } catch (error) {
      this.logger.error(`Failed to launch Roblox on ${ip}:${adbPort}:`, error);
      return false;
    }
  }

  /**
   * Inject a Roblox cookie into the device's WebView cookie database via ADB + SQLite
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   * @param cookie The .ROBLOSECURITY cookie value
   * @returns True if injection was successful
   */
  async injectCookie(
    ip: string,
    adbPort: number,
    cookie: string,
  ): Promise<boolean> {
    const COOKIE_DB =
      "/data/data/com.roblox.client/app_webview/Default/Cookies";

    try {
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
      return true;
    } catch (error) {
      this.logger.error(`Failed to inject cookie for ${ip}:${adbPort}:`, error);
      return false;
    }
  }

  /**
   * Push Lua script to the device
   * @param ip The IP address of the device
   * @param adbPort The adb port of the device
   * @returns True if the file was pushed successfully
   */
  async pushLuaScript(ip: string, adbPort: number): Promise<boolean> {
    try {
      // Inject config before pushing
      const configScript = this.luaConfigService.getBotConfig();

      // Write config to a separate file
      const configFile = join(this.luaBasePath, `config.lua`);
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
      const messagingModule = join(
        this.luaBasePath,
        "games/MM2/modules/messaging.luau",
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
      const mainScript = join(this.luaBasePath, "games/MM2/index.luau");

      const DEST = "/storage/emulated/0/Delta/Autoexecute";
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${configFile}" ${DEST}/config.lua`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${websocketModule}" ${DEST}/websocket.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${tradeHandlerModule}" ${DEST}/tradeHandler.luau`,
      );
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${messagingModule}" ${DEST}/messaging.luau`,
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
      await this.executeAdbCommand(
        `-s ${ip}:${adbPort} push "${mainScript}" ${DEST}/index.luau`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to push Lua file to device on adbPort ${adbPort}:`,
        error,
      );
      return false;
    }
  }
}
