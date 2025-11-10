import { exec } from "child_process";
import { writeFile } from "fs/promises";
import { join } from "path";
import { promisify } from "util";
import { adbConfig, luaConfig } from "../../config/index.js";
import { getBotConfig } from "./bot.lua.config.js";

/**
 * Service for handling ADB operations to reconnect bots
 */
export class AdbService {
  private adbPath: string;
  private luaBasePath: string;

  constructor() {
    // Get ADB path from environment variables
    this.adbPath = adbConfig.path;

    // Simple relative path to lua directory from src/bot-management
    this.luaBasePath = luaConfig.path;
  }

  /**
   * Execute an ADB command
   * @param command The ADB command to execute
   * @returns The command output
   */
  private async executeAdbCommand(command: string): Promise<string> {
    try {
      const fullCommand = `${this.adbPath} ${command}`;

      const { stdout } = await promisify(exec)(fullCommand);

      return stdout.trim();
    } catch (error: any) {
      console.error(`ADB command error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Connect to a device using ADB, or verify connection if already connected. Returns true if connection is successful.
   * @param adbPort The adb port to connect to
   */
  async connectToDevice(adbPort: number): Promise<boolean> {
    try {
      // Check if already connected
      const devices = await this.executeAdbCommand("devices");

      if (devices.includes(`127.0.0.1:${adbPort}`)) {
        return true;
      }

      // Not connected, try to connect
      await this.executeAdbCommand(`connect 127.0.0.1:${adbPort}`);

      // Verify connection was successful
      const result = await this.executeAdbCommand("devices");
      return result.includes(`127.0.0.1:${adbPort}`);
    } catch (error) {
      console.error(`Failed to connect to device on adbPort ${adbPort}:`, error);
      return false;
    }
  }

  /**
   * Launch Roblox with the specified place ID and link code
   * @param adbPort The adb port of the device
   * @param placeId The Roblox place ID
   * @param linkCode The link code for joining the game
   * @returns True if the launch was successful
   */
  async launchRoblox(adbPort: number, placeId: string, linkCode: string): Promise<boolean> {
    try {
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} shell am force-stop com.roblox.client`);

      await new Promise((resolve) => setTimeout(resolve, 3000));

      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${linkCode}"`;
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} shell am start -a android.intent.action.VIEW -d ${fullLink}`,
      );

      return true;
    } catch (error) {
      console.error(`Failed to launch Roblox on adbPort ${adbPort}:`, error);
      return false;
    }
  }

  /**
   * Push Lua script to the device
   * @param adbPort The adb port of the device
   * @returns True if the file was pushed successfully
   */
  async pushLuaScript(adbPort: number): Promise<boolean> {
    try {
      // Inject config before pushing
      const configScript = getBotConfig();

      // Write config to a separate file
      const configFile = join(this.luaBasePath, `config.lua`);
      await writeFile(configFile, configScript);

      // Push modular bot files
      const websocketModule = join(this.luaBasePath, "games/MM2/modules/websocket.luau");
      const tradeHandlerModule = join(this.luaBasePath, "games/MM2/modules/tradeHandler.luau");
      const messagingModule = join(this.luaBasePath, "games/MM2/modules/messaging.luau");
      const playerEventsModule = join(this.luaBasePath, "games/MM2/modules/playerEvents.luau");
      const botActionsModule = join(this.luaBasePath, "games/MM2/modules/botActions.luau");
      const mainScript = join(this.luaBasePath, "games/MM2/index.luau");

      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${configFile}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${websocketModule}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${tradeHandlerModule}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${messagingModule}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${playerEventsModule}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${botActionsModule}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      await this.executeAdbCommand(
        `-s 127.0.0.1:${adbPort} push "${mainScript}" /storage/emulated/0/Delta/Autoexecute/`,
      );
      return true;
    } catch (error) {
      console.error(`Failed to push Lua file to device on adbPort ${adbPort}:`, error);
      return false;
    }
  }
}
