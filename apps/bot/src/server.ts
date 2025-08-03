/* eslint-disable turbo/no-undeclared-env-vars */
import { createServer } from 'http';
import noblox from 'noblox.js';
import { WebSocketServer } from 'ws';
import app from './app.js';
import { BotManager } from './bot-management/core/bot.manager.js';
import { automatedSync } from './communication/services/automated-sync.js';
import { SocketIOManager } from './communication/socketio/manager.js';
import { WSManager } from './communication/websocket/manager.js';
import { proxyConfig, serverConfig } from './config/index.js';
import { TradeTimeoutService } from './services/index.js';
import { TaskManager } from './tasks/index.js';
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

// 4. Initialize task management and services
console.log('Initializing task management and bot services...');
const taskManager = TaskManager.getInstance();
const tradeTimeoutService = TradeTimeoutService.getInstance();

// 5. Initialize socials module after BotManager is ready
import { initializeSocials, startRecoveryService } from './bot-management/socials/index.js';

// Initialize socials after BotManager is fully ready
initializeSocials();
startRecoveryService();

// 6. Start automated quantity sync (every 30 minutes)
automatedSync.start(30);

// 7. Start server
server.listen(serverConfig.port);

// 8. Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  // Stop services
  tradeTimeoutService.shutdown();
  taskManager.shutdown();
  
  // Close server
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  
  // Stop services
  tradeTimeoutService.shutdown();
  taskManager.shutdown();
  
  // Close server
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

// Optional: Add Express routes
app.get('/', (req, res) => {
  res.send('Server is running');
});

