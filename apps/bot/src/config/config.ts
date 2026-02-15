/* eslint-disable turbo/no-undeclared-env-vars */
import * as dotenv from "dotenv";
import path, { dirname } from "path";
import { fileURLToPath } from "url";

// Get the equivalent of __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

/**
 * Application configuration
 * Centralizes all configuration settings and environment variables
 */
export const config = {
  // ADB configuration
  adb: {
    path: process.env.ADB_PATH || "adb",
  },
  // Server configuration
  server: {
    rootServerIP: process.env.ROOT_SERVER || "http://localhost:3000",
    port: parseInt(process.env.PORT || "3000"),
    publicHost: process.env.PUBLIC_HOST || "127.0.0.1",
    botWsUrl: process.env.BOT_WS_URL,
  },
  socket: {
    siteAuthKey: process.env.SITE_AUTH_KEY,
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(",") || [
      "http://localhost:3000",
      "http://localhost:5173",
      "https://firecamp.dev",
    ],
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
    path: path.resolve(__dirname, "../../lua"),
  },
  // Proxy configuration
  proxy: {
    url: process.env.PROXY_URL as string,
    key: process.env.PROXY_KEY as string,
    enabled: process.env.PROXY_ENABLED === "true",
  },
  // Add other configuration sections as needed
};
