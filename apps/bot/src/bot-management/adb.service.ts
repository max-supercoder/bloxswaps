import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);

/**
 * Service for handling ADB operations to reconnect bots
 */
export class AdbService {
  private adbPath: string;
  private luaBasePath: string;

  constructor() {
    // Get ADB path from environment variables
    this.adbPath = process.env.ADB_PATH || 'adb';
    
    // Simple relative path to lua directory from src/bot-management
    this.luaBasePath = join(dirname(fileURLToPath(import.meta.url)), '../../lua');
    
  }

  /**
   * Execute an ADB command
   * @param command The ADB command to execute
   * @returns The command output
   */
  private async executeAdbCommand(command: string): Promise<string> {
    try {
      const fullCommand = `${this.adbPath} ${command}`;
      
      const { stdout, stderr } = await execAsync(fullCommand);
      
      if (stderr) {
        console.warn(`ADB command warning: ${stderr}`);
      }
      
      return stdout.trim();
    } catch (error: any) {
      console.error(`ADB command error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Connect to a device using ADB, or verify connection if already connected. Returns true if connection is successful.
   * @param port The port to connect to
   */
  async connectToDevice(port: number): Promise<boolean> {
    try {
      // Check if already connected
      const devices = await this.executeAdbCommand('devices');

      if (devices.includes(`127.0.0.1:${port}`)) {
        return true;
      }

      // Not connected, try to connect
      await this.executeAdbCommand(`connect 127.0.0.1:${port}`);
      
      // Verify connection was successful
      const result = await this.executeAdbCommand('devices');
      return result.includes(`127.0.0.1:${port}`);
    } catch (error) {
      console.error(`Failed to connect to device on port ${port}:`, error);
      return false;
    }
  }

  /**
   * Launch Roblox with the specified place ID and access code
   * @param port The port of the device
   * @param placeId The Roblox place ID
   * @param accessCode The access code for joining the game
   * @returns True if the launch was successful
   */
  async launchRoblox(port: number, placeId: string, accessCode: string): Promise<boolean> {
    try {
      await this.executeAdbCommand(`-s 127.0.0.1:${port} shell am force-stop com.roblox.client`);
      
      const fullLink = `"roblox://experiences/start?placeId=${placeId}\\&linkCode=${accessCode}"`;
      await this.executeAdbCommand(`-s 127.0.0.1:${port} shell am start -a android.intent.action.VIEW -d ${fullLink}`);
      
      return true;
    } catch (error) {
      console.error(`Failed to launch Roblox on port ${port}:`, error);
      return false;
    }
  }

  /**
   * Push Lua script to the device
   * @param port The port of the device
   * @param game The game identifier to determine which Lua file to push
   * @returns True if the file was pushed successfully
   */
  async pushLuaScript(port: number, game: string): Promise<boolean> {
    try {
      const interactFile = join(this.luaBasePath, `interact.lua`);
      const luaFile = join(this.luaBasePath, `${game.toLowerCase()}.lua`);

      // Push the interact.lua file separately with its own error handling
      try {
        await this.executeAdbCommand(`-s 127.0.0.1:${port} push "${luaFile}" /storage/emulated/0/Delta/Autoexecute/`);
        
        // Check if the interact.lua file exists - we use a command that doesn't error out
        const checkFile = await this.executeAdbCommand(`-s 127.0.0.1:${port} shell "[ -f /storage/emulated/0/Delta/Autoexecute/interact.lua ] && echo 'exists' || echo 'not exists'"`);
        
        // If the file doesn't exist or we couldn't determine, push it
        if (checkFile.trim() !== "exists") {
          await this.executeAdbCommand(`-s 127.0.0.1:${port} push "${interactFile}" /storage/emulated/0/Delta/Autoexecute/`);
        }
      } catch (interactFileError) {
        console.error(`Failed to push interact.lua file:`, interactFileError);

      }
      
      return true;
    } catch (error) {
      console.error(`Failed to push Lua file to device on port ${port}:`, error);
      return false;
    }
  }
}
