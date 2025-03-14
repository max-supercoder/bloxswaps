/* eslint-disable turbo/no-undeclared-env-vars */
import path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Get the equivalent of __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Application configuration
 * Centralizes all configuration settings and environment variables
 */
export const config = {
    // ADB configuration
    adb: {
        path: process.env.ADB_PATH || 'adb',
    },
    // Server configuration
    server: {
        port: parseInt(process.env.PORT || '3000'),
    },
    socket: {
        siteAuthKey: process.env.SITE_AUTH_KEY,
    },
    // Bot configuration
    bot: {
        botAuthToken: process.env.BOT_AUTH_TOKEN,
    },
    // Discord configuration
    discord: {
        webhookUrl: process.env.DISCORD_WEBHOOK_URL,
    },
    // Lua configuration
    lua: {
        path: path.resolve(__dirname, '../../lua'),
    },
    // Add other configuration sections as needed
};
