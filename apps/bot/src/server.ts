/* eslint-disable turbo/no-undeclared-env-vars */
import { createServer } from 'http';
import noblox from 'noblox.js';
import app from './app.js';
import { BotManager } from './bot-management/bot.manager.js';
import { startRecoveryService } from './bot-management/socials.js';
import { proxyConfig, serverConfig } from './config/index.js';
import { ConnectionManager } from './socket/manager.js';

// 1. Create HTTP server first
export const server = createServer(app);

// 2. Initialize connection manager AFTER server creation
export const manager = new ConnectionManager();

noblox.configure({
  proxy: {
    url: proxyConfig.url,
    key: proxyConfig.key,
    enabled: proxyConfig.enabled,
  },
});

// 3. Initialize bot manager
BotManager.init(manager.getActiveBots());

// 4. Start recovery service for blocked users
startRecoveryService();

// 5. Start server
server.listen(serverConfig.port);

// Optional: Add Express routes
app.get('/', (req, res) => {
  res.send('Server is running');
});

