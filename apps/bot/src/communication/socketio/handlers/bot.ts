import { botManager } from "../../../bot-management/index.js";

/**
 * Socket.IO Bot Management Handlers for Admin Panel
 * Handles bot lifecycle operations from the admin interface
 */
export const botHandlers = {
  /**
   * Restart a bot by clearing stale reconnect state and triggering a fresh reconnect
   */
  restartBot: async (
    data: { botId: string },
    callback: (data: { success: boolean; message: string }) => void,
  ) => {
    try {
      if (!data?.botId) {
        if (callback) {
          callback({ success: false, message: "botId is required" });
        }
        return;
      }

      console.log(`[SOCKETIO] Restart bot request received for bot: ${data.botId}`);

      // Clear any stale reconnect state (exhausted attempts, backoff timers)
      botManager.clearReconnectState(data.botId);

      // Trigger reconnection
      const result = await botManager.tryReconnect(data.botId);

      if (callback) {
        callback({
          success: result,
          message: result
            ? `Bot ${data.botId} restarted successfully`
            : `Bot ${data.botId} failed to restart - check logs for details`,
        });
      }
    } catch (error) {
      console.error(`[SOCKETIO] Error restarting bot ${data?.botId}:`, error);
      if (callback) {
        callback({
          success: false,
          message: `Error restarting bot: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  },
};
