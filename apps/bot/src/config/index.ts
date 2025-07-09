// Import the config object
import { config } from './config.js';

// Export individual sections for convenience
export const {
    adb: adbConfig,
    server: serverConfig,
    discord: discordConfig,
    lua: luaConfig,
    socket: socketConfig,
    bot: botConfig,
    proxy: proxyConfig,
} = config;
