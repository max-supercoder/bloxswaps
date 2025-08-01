/* eslint-disable turbo/no-undeclared-env-vars */
import { createServer } from 'http';
import noblox from 'noblox.js';
import { WebSocketServer } from 'ws';
import app from './app.js';
import { BotManager } from './bot-management/core/bot.manager.js';
import { startRecoveryService } from './bot-management/socials/index.js';
import { automatedSync } from './communication/services/automated-sync.js';
import { SocketIOManager } from './communication/socketio/manager.js';
import { WSManager } from './communication/websocket/manager.js';
import { proxyConfig, serverConfig } from './config/index.js';
import { BotWebSocket } from './types/connection.types.js';

// 1. Create HTTP server first
export const server = createServer(app);

// 2. Create WebSocket server for bot communication
const wss = new WebSocketServer({
  server,
  path: '/bot',
  perMessageDeflate: {
    zlibDeflateOptions: {
      level: 1  // Fastest compression
    },
    clientNoContextTakeover: true,
    serverNoContextTakeover: true,
    threshold: 1024,
    concurrencyLimit: 10
  }
});

// 3. Initialize WebSocket manager
export const wsManager = new WSManager(wss);

// 4. Initialize Socket.IO manager for admin panel
export const socketIOManager = new SocketIOManager(server);

// 5. Create active bots map for BotManager
const activeBots = new Map<string, BotWebSocket>();

noblox.configure({
  proxy: {
    url: proxyConfig.url,
    key: proxyConfig.key,
    enabled: proxyConfig.enabled,
  },
});

noblox.setKickPlayerLogging(false);

// 3. Initialize bot manager
BotManager.init(activeBots);

// 4. Start recovery service for blocked users
startRecoveryService();

// 5. Start automated quantity sync (every 30 minutes)
automatedSync.start(30);

// 6. Start server
server.listen(serverConfig.port);

// Optional: Add Express routes
app.get('/', (req, res) => {
  res.send('Server is running');
});

