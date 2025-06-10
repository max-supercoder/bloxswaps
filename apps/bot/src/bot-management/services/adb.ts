import { exec } from 'child_process';
import { promisify } from 'util';
import { join } from 'path';
import { adbConfig, luaConfig } from '../../config/index.js';
import { BotType } from '@bloxswaps/database';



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
   * Launch Roblox and push required Lua scripts
   * @param adbPort The adb port of the device
   * @param placeId The Roblox place ID
   * @param linkCode The link code for joining the game
   * @param bot The bot configuration
   * @returns True if both operations were successful
   */
  async setupBot(
    adbPort: number,
    placeId: string,
    linkCode: string,
    bot: { type: BotType }
  ): Promise<boolean> {
    try {
      // Stop Roblox if it's running
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} shell am force-stop com.roblox.client`);

      // Push Lua scripts based on place ID and bot type
      switch (placeId) {
        case "142823291": {
          const interactFile = join(this.luaBasePath, 'interact.lua');
          const luaFile = bot.type === BotType.STORAGE
            ? join(this.luaBasePath, 'storage_bot.lua')
            : join(this.luaBasePath, 'mm2.lua');

          await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${luaFile}" /storage/emulated/0/Delta/Autoexecute/`);
          await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} push "${interactFile}" /storage/emulated/0/Delta/Autoexecute/`);
          break;
        }
        default:
          console.warn(`No Lua scripts configured for placeId: ${placeId}`);
      }

      // Launch Roblox with the specified place and link code
      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${linkCode}"`;
      await this.executeAdbCommand(`-s 127.0.0.1:${adbPort} shell am start -a android.intent.action.VIEW -d ${fullLink}`);

      return true;
    } catch (error) {
      console.error(`Failed to launch Roblox and push scripts on adbPort ${adbPort}:`, error);
      return false;
    }
  }
}
