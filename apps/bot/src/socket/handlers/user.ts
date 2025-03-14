/*
import { BotWebSocket } from '../../types/connection.types.js';
import { blacklistService } from '../services/user.js';
import { sendMessage } from '../utils/websocket.utils.js';


export const userHandler = {
  blacklistUser: async (ws: BotWebSocket, data: { userId: string, userName: string }) => {
      try {
        const { userId, userName } = data;
        
        if (!userId || !userName) {
          console.error('Missing required fields for blacklisting user');
          return;
        }

        const isBlacklisted = await blacklistService.isBlacklisted(userId);
        if (isBlacklisted) {
          console.error('User is already blacklisted');
          return;
        }

        await blacklistService.addToBlacklist(userId, userName);
        sendMessage(ws.id, 'blacklist_success', { message: 'USER_BLACKLISTED' });
      } catch (error) {
        console.error('Blacklist error:', error);
      }
  },

  getBlacklist: async (ws: BotWebSocket,userId: string) => {
      try {
        const blacklist = await blacklistService.isBlacklisted(userId);
        if (!blacklist) {
          console.error('User is not blacklisted');
          return;
        }
        sendMessage(ws.id, 'blacklist_success', { message: 'USER_BLACKLISTED' });
      } catch (error) {
        console.error('Blacklist error:', error);
      }
  },

  removeBlacklistUser: async (ws: BotWebSocket, userId: string) => {
      try {
        if (!userId) {
          console.error('Missing user ID for blacklist removal');
          return;
        }
        await blacklistService.removeUserFromBlacklist(userId);
        sendMessage(ws.id, 'blacklist_success', { message: 'USER_REMOVED_FROM_BLACKLIST' });
      } catch (error) {
        console.error('Remove blacklist error:', error);
      }
  }
}; 
*/
