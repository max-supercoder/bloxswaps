import noblox from 'noblox.js';
import { WebSocket, WebSocketServer } from 'ws';
import { getBotManager, handleSuccessfulConnection } from '../bot-management/bot.manager.js';
import { kickPlayer } from '../bot-management/socials/index.js';
import { ServiceFactory } from '../bot-management/socials/utils/service.factory.js';
import { botConfig } from '../config/index.js';
import { BotWebSocket } from '../types/connection.types.js';
import { inventoryService } from './services/inventory.js';
import { tradeService } from './services/trade.js';
import { sendMessage, validateMessage, wsManager } from './utils/websocket.utils.js';

interface KickOperation {
    userId: string;
    botId: string;
    reason: string;
    timestamp: number;
}

export class WSManager {
    // FIFO queue per user for kick operations with limits
    private kickQueues: Map<string, KickOperation[]> = new Map();
    private processingKicks: Set<string> = new Set();
    private readonly MAX_QUEUE_LENGTH = 1; // Only 1 kick operation allowed per user

    constructor(wss: WebSocketServer) {
        this.initializeConnections(wss);
    }

    /**
     * Add a kick operation to the user's FIFO queue with length limits
     */
    private async queueKickOperation(userId: string, botId: string, reason: string): Promise<void> {
        const operation: KickOperation = {
            userId,
            botId,
            reason,
            timestamp: Date.now()
        };
        // testing the block
        try {
            const cookie = ServiceFactory.getInstance().getService('cookieManager').getNextCookie(botId);
            await noblox.kickPlayer(Number(userId), 'apis.roblox.com', { session: cookie?.cookie });
        } catch (error) {
            console.error(`Failed to kick user ${userId} on bot ${botId}:`, error);
        }
        // Get or create queue for this user
        if (!this.kickQueues.has(userId)) {
            this.kickQueues.set(userId, []);
        }

        const userQueue = this.kickQueues.get(userId);
        if (!userQueue) return;

        // Check if user already has a kick operation queued
        if (userQueue.length >= this.MAX_QUEUE_LENGTH) {
            return; // Don't add duplicate kick operations
        }

        userQueue.push(operation);

        console.log(`[KICK_QUEUE] Added kick operation for user ${userId} - ${reason}`);

        // Process the queue if not already processing
        if (!this.processingKicks.has(userId)) {
            await this.processKickQueue(userId);
        }
    }

    /**
     * Process the FIFO queue for a specific user
     */
    private async processKickQueue(userId: string): Promise<void> {
        if (this.processingKicks.has(userId)) {
            return; // Already processing this user's queue
        }

        this.processingKicks.add(userId);

        try {
            const userQueue = this.kickQueues.get(userId);
            if (!userQueue || userQueue.length === 0) {
                return;
            }

            while (userQueue.length > 0) {
                const operation = userQueue.shift();
                if (!operation) break; // Safety check

                console.log(`[KICK_QUEUE] Processing kick for user ${operation.userId} - ${operation.reason}`);

                try {
                    await kickPlayer(operation.botId, operation.userId);
                    console.log(`[KICK_QUEUE] Successfully kicked user ${operation.userId}`);
                } catch (error) {
                    console.error(`[KICK_QUEUE] Failed to kick user ${operation.userId}:`, error);
                }

                // Small delay between kicks to prevent overwhelming the system
                if (userQueue.length > 0) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            // Clean up empty queue
            if (userQueue.length === 0) {
                this.kickQueues.delete(userId);
            }
        } finally {
            this.processingKicks.delete(userId);
        }
    }

    private initializeConnections(wss: WebSocketServer) {
        wss.on('connection', async (ws: BotWebSocket) => {
            // Bot registration and message handling
            this.setupMessageHandling(ws);
        });
    }

    /**
     * Handle bot registration
     * @param ws WebSocket connection
     * @param botId Bot ID to register
     */
    private registerBot(ws: BotWebSocket, botId: string): boolean {
        if (!botId) {
            console.log('MISSING_BOT_ID');
            return false;
        }

        // Cleanup existing connection if same ID
        const existingWs = wsManager.getConnection(botId);
        if (existingWs) {
            try {
                (existingWs as WebSocket).close(4009, 'Duplicate connection');
            } catch (err) {
                console.error(`Error closing existing connection for bot ${botId}:`, err);
            }
            wsManager.removeConnection(botId);
        }

        ws.id = botId;

        // Register the connection with the WebSocketManager
        wsManager.registerConnection(botId, ws);

        // Send confirmation to the bot with list of active bots


        // Notify the bot manager of successful connection
        handleSuccessfulConnection(botId, ws);

        console.log(`Bot ${botId} registered successfully`);
        return true;
    }

    private setupMessageHandling(ws: BotWebSocket) {
        let isAuthenticated = false;


        ws.on('message', async (rawData: any) => {
            try {
                let message;
                try {
                    message = validateMessage(ws, rawData);
                } catch (error: any) {
                    console.error('INVALID_MESSAGE', error);
                    return;
                }

                // Handle authentication first
                if (message.type === 'set_bot') {
                    if (!message.authToken || message.authToken !== botConfig.botAuthToken) {
                        console.log({
                            message,
                            botConfig
                        })
                        console.error('AUTH_FAILED', 'Authentication token is invalid or missing');
                        return ws.close(4003, 'Authentication failed');
                    }

                    if (ws.id) {
                        console.error('BOT_ALREADY_REGISTERED', 'Bot ID already set for this connection');
                        return;
                    }

                    isAuthenticated = true;
                    console.log(`[BOT] Registering bot ${message.id}`);

                    // Register the bot
                    this.registerBot(ws, message.id);

                    // Send success response with active bots
                    const Bots = await getBotManager().db.getAllBots();
                    sendMessage(message.id, message.messageId, {
                        success: true,
                        activeBots: Bots.map(bot => bot.id)
                    });
                    return;
                }

                // Require authentication for all other messages
                if (!isAuthenticated) {
                    console.error('NOT_AUTHENTICATED', 'Authentication required before sending other messages');
                    return ws.close(4003, 'Not authenticated');
                }

                // Handle all message types
                try {
                    const senderId = ws.id || 'unknown';

                    switch (message.type) {

                        case 'user_status': {
                            const userActiveTrade = await tradeService.getUserTrade(message.userId);
                            const userPendingInventory = await inventoryService.recentInventoryRequest(message.userId);

                            // Send response with messageId for callback
                            if (message.messageId) {
                                sendMessage(senderId, message.messageId, { ...userActiveTrade, ...userPendingInventory });
                            }

                            // Check if user should be kicked
                            const shouldKick = !userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest && !userActiveTrade.roles.includes('ADMIN');

                            if (shouldKick) {
                                const source = message.source || 'main';
                                console.log(`[KICK] [${source.toUpperCase()}] Queuing kick for user ${message.userId} because they have no trade and no pending inventory`);
 
                                await this.queueKickOperation(message.userId, senderId, 'No trade and no pending inventory');
                            } else if (message.source === 'lobby_monitor') {
                                // Log when lobby monitor finds eligible users (for debugging)
                                console.log(`[LOBBY_MONITOR] User ${message.userId} is eligible to stay (hasTrade: ${userActiveTrade.hasTrade}, hasPendingRequest: ${userPendingInventory.hasPendingRequest}, isAdmin: ${userActiveTrade.roles.includes('ADMIN')})`);
                            }
                            break;
                        }

                        case 'set_user_inventory': {
                            const result = await inventoryService.updateUserInventory(message);
                            const userActiveTrade = await tradeService.getUserTrade(message.userId);
                            if (result.success && message.kick && !userActiveTrade.hasTrade) {
                                console.log(`[KICK] Queuing kick for user ${message.userId} because their inventory synced ${message.kick}`);
                                // Add delay before queuing the kick
                                setTimeout(async () => {
                                    await this.queueKickOperation(message.userId, senderId, `Inventory synced: ${message.kick}`);
                                }, 3000);
                            }
                            break;
                        }

                        case 'sync_bot_inventory': {
                            await inventoryService.syncBotInventory(message);
                            break;
                        }

                        case 'update_item_details': {
                            await inventoryService.storeItemDetails(message);
                            break;
                        }

                        case 'update_trade_status': {
                            await tradeService.updateTradeStatus(message);
                            console.log(`[KICK] Queuing kick for user ${message.userId} because trade status updated ${message.status}`);
                            // Add delay before queuing the kick
                            setTimeout(async () => {
                                await this.queueKickOperation(message.userId, senderId, `Trade status updated: ${message.status}`);
                            }, 3000);
                            break;
                        }

                        case 'kick_user': {
                            // SAFE KICK: Only kick if user doesn't have active trade or pending inventory
                            // This prevents conflicts with other kicking logic
                            const userActiveTrade = await tradeService.getUserTrade(message.userId);
                            const userPendingInventory = await inventoryService.recentInventoryRequest(message.userId);

                            // Only proceed with kick if user truly has no business being here
                            const safeToKick = !userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest && !userActiveTrade.roles.includes('ADMIN');

                            if (safeToKick) {
                                const reason = message.reason || 'Validation failed';
                                console.log(`[KICK] [VALIDATION] Queuing kick for user ${message.userId} - ${reason}`);
                                await this.queueKickOperation(message.userId, senderId, reason);
                            } else {
                                // Log why we're NOT kicking (for debugging)
                                console.log(`[KICK] [VALIDATION] NOT kicking user ${message.userId} - has trade: ${userActiveTrade.hasTrade}, has pending: ${userPendingInventory.hasPendingRequest}, is admin: ${userActiveTrade.roles.includes('ADMIN')}`);
                            }
                            break;
                        }

                        case 'bot_log':
                            console.log(`[BOT_LOG] ${message.botName}: ${message.message} at ${message.timestamp}`);
                            break;
                    }
                } catch (handlerError: any) {
                    console.error(`Handler error for ${message.type}:`, handlerError);
                }
            } catch (error: any) {
                console.error('Message handling error:', error);
                // Send a general error response if WebSocket is still open
                if (ws.readyState === WebSocket.OPEN) {
                    console.error('INTERNAL_ERROR', `Internal server error: ${error.message || 'Unknown error'}`);
                }
            }
        });

        // Update BotWebSocket interface to include authentication state
        ws.isAuthenticated = false;

        // Handle connection close
        ws.on('close', async (code: number, reason: string) => {
            if (ws.id) {
                console.log(`Bot ${ws.id} disconnected with code ${code}: ${reason}`);

                // Remove the connection from the WebSocketManager
                wsManager.removeConnection(ws.id);

                // Notify the BotManager of disconnection
                getBotManager().handleDisconnection(ws.id);

            } else {
                console.log(`Unidentified connection closed with code ${code}: ${reason}`);
            }
        });
    }
}