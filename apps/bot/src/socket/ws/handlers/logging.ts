import { EventHandler, EventHandlerContext } from './types.js';

export const loggingHandler: EventHandler = {
  name: 'logging',
  
  events: {
    bot_log: async (message: any, _context: EventHandlerContext) => {
      console.log(`[BOT_LOG] ${message.botName}: ${message.message} at ${message.timestamp}`);
    }
  }
};
