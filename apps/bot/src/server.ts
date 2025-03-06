import { createServer } from 'http';
import { prisma } from './db/prisma.js';
import { ConnectionManager } from './socket/manager.js';
import { BotManager } from './bot-management/bot.manager.js';
import app from './app.js';
// Load environment variables

// 1. Create HTTP server first
export const server = createServer(app);

// 2. Initialize connection manager AFTER server creation
export const manager = new ConnectionManager(prisma);

// 3. Initialize bot manager
BotManager.init(prisma, manager.getActiveBots());

// 4. Start server
const PORT = process.env.SERVER_PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Optional: Add Express routes
app.get('/', (req, res) => {
  res.send('Server is running');
}); 
