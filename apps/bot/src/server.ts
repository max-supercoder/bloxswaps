/* eslint-disable turbo/no-undeclared-env-vars */
import { createServer } from 'http';
import { prisma } from '@bloxswaps/database';
import { ConnectionManager } from './socket/manager.js';
import { BotManager } from './bot-management/bot.manager.js';
import app from './app.js';
import { serverConfig } from './config/index.js';

// 1. Create HTTP server first
export const server = createServer(app);

// 2. Initialize connection manager AFTER server creation
export const manager = new ConnectionManager();

// 3. Initialize bot manager
BotManager.init(prisma, manager.getActiveBots());

// 4. Start server
const PORT = serverConfig.port;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Optional: Add Express routes
app.get('/', (req, res) => {
  res.send('Server is running');
}); 
