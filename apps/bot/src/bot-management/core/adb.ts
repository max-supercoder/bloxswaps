import { exec } from 'child_process';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { promisify } from 'util';
import { adbConfig, luaConfig } from '../../config/index.js';
import { getBotConfig } from './bot.lua.config.js';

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
      const devices = await this.executeAdbCommand('devices');

      if (devices.includes(`127.0.0.1:${adbPort}`)) {
        return true;
      }

      // Not connected, try to connect
      await this.executeAdbCommand(`connect 127.0.0.1:${adbPort}`);

      // Verify connection was successful
      const result = await this.executeAdbCommand('devices');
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

      await new Promise(resolve => setTimeout(resolve, 3000));

      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${linkCode}"`;
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} shell am start -a android.intent.action.VIEW -d ${fullLink}`);

      return true;
    } catch (error) {
      console.error(`Failed to launch Roblox on adbPort ${adbPort}:`, error);
      return false;
    }
  }

  /**
   * Push Lua script to the device
   * @param placeId The place ID of the game
   * @param adbPort The adb port of the device
   * @returns True if the file was pushed successfully
   */
  async pushLuaScript(placeId: string, adbPort: number): Promise<boolean> {
    try {
      // Inject config before pushing
      const configScript = getBotConfig();

      // Write config to a separate file
      const configFile = join(this.luaBasePath, `config.lua`);
      await writeFile(configFile, configScript);

      // Map supported placeId to folder and main file name
      interface GameFilesInfo {
        folder: string,
        mainScript: string
      }

      const placeIdToGame: Record<string, GameFilesInfo> = {
        // Adopt Me
        '920587237': { folder: 'AM', mainScript: 'index.luau' },
        // MM2
        '142823291': { folder: 'MM2', mainScript: 'index.luau' },
        // Add new games here
        // 'PLACE_ID': { folder: 'FOLDER_NAME', mainScript: 'index.luau' }
      };

      const gameInfo = placeIdToGame[placeId];
      if (!gameInfo) {
        throw new Error(`Unsupported placeId: ${placeId}`);
      }

      const moduleBase = join(this.luaBasePath, `games/${gameInfo.folder}/modules`);
      const websocketModule = join(moduleBase, 'websocket.luau');
      const tradeHandlerModule = join(moduleBase, 'tradeHandler.luau');
      const messagingModule = join(moduleBase, 'messaging.luau');
      const playerEventsModule = join(moduleBase, 'playerEvents.luau');
      const botActionsModule = join(moduleBase, 'botActions.luau');
      const mainScript = join(this.luaBasePath, `games/${gameInfo.folder}/${gameInfo.mainScript}`);

      // Optionally: Add logic here for custom per-game required files/modules

      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${configFile}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${websocketModule}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${tradeHandlerModule}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${messagingModule}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${playerEventsModule}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${botActionsModule}" /storage/emulated/0/Delta/Autoexecute/`);
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${mainScript}" /storage/emulated/0/Delta/Autoexecute/`);
      return true;
    } catch (error) {
      console.error(`Failed to push Lua file to device on adbPort ${adbPort}:`, error);
      return false;
    }
  }
}

