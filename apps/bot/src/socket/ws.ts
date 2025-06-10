import ws, { WebSocket, WebSocketServer } from 'ws';
import { getBotManager, handleSuccessfulConnection } from '../bot-management/bot.manager.js';
import { kickPlayer } from '../bot-management/socials.js';
import { botConfig } from '../config/index.js';
import { BotWebSocket } from '../types/connection.types.js';
import { sendMessage, validateMessage, wsManager, botRegistry, getConnectedStorageBot } from './utils/websocket.utils.js';
import { inventoryService } from './services/inventory.js';
import { tradeService } from './services/trade.js';
import { BotType } from '@bloxswaps/database';


export class WSManager {
    constructor(wss: WebSocketServer) {
        this.initializeConnections(wss);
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
                        console.error('AUTH_FAILED', 'Authentication token is invalid or missing');
                        return ws.close(4003, 'Authentication failed');
                    }

                    if (ws.id) {
                        console.error('BOT_ALREADY_REGISTERED', 'Bot ID already set for this connection');
                        return;
                    }

                    isAuthenticated = true;

                    // Register the bot
                    this.registerBot(ws, message.id);

                    // Get the bot details to find its linkcode
                    const currentBot = await getBotManager().db.getBotById(message.id);

                    if (!currentBot) {
                        console.error(`Bot ${message.id} not found in database`);
                        return ws.close(4004, 'Bot not found');
                    }

                    const sameLobbyBots = await getBotManager().db.getLobbyBots(currentBot.linkCode);
                    console.log(`[BOT] Found ${sameLobbyBots.length} bots in the same lobby (linkCode: ${currentBot.linkCode})`);

                    // Add all same-lobby bots to registry (avoid duplicates)
                    for (const bot of sameLobbyBots) {
                        if (!botRegistry[bot.id]) {
                            botRegistry[bot.id] = {
                                type: bot.type,
                                linkCode: bot.linkCode,
                                assignedPlayerId: undefined
                            };
                        }
                    }

                    sendMessage(message.id, message.messageId, {
                        activeBots: sameLobbyBots.map(bot => ({
                            id: bot.id
                        }))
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

                            let assignedBotId = null;
                            let shouldCheckNext = false;

                            // If user has a trade, assign to a trading bot (prevent multiple bots trading same player)
                            if (userActiveTrade.hasTrade) {
                                // Check if player is already assigned to a bot
                                const existingBotId = Object.entries(botRegistry)
                                    .find(([_botId, bot]: [string, any]) => bot.assignedPlayerId === message.userId)?.[0];

                                if (existingBotId && wsManager.getConnection(existingBotId)) {
                                    // Player already assigned and bot is online
                                    assignedBotId = existingBotId;

                                    // If requesting bot is not the assigned bot, tell it to check next user
                                    if (existingBotId !== senderId) {
                                        shouldCheckNext = true;
                                    }
                                } else {
                                    // Assign to requesting bot if it's a trading bot
                                    const requesterBot = botRegistry[senderId];
                                    if (requesterBot?.type === BotType.TRADING) {
                                        assignedBotId = senderId;
                                        // Update bot registry with assigned player
                                        botRegistry[senderId] = {
                                            ...requesterBot,
                                            assignedPlayerId: message.userId
                                        };

                                        // Send storage_item_request to storage bot in same lobby
                                        const storageBotId = await getConnectedStorageBot(senderId);
                                        if (storageBotId && userActiveTrade.trade.items.receiveItems.length > 0) {
                                            sendMessage(storageBotId, 'storage_item_request', {
                                                tradingBotId: senderId,
                                                tradeDetails: userActiveTrade.trade
                                            });
                                        }
                                    }
                                }
                            }

                            // Send response with messageId for callback
                            if (message.messageId) {
                                if (shouldCheckNext) {
                                    // If requesting bot is not assigned, only send checkNextUser flag
                                    sendMessage(senderId, message.messageId, {
                                        checkNextUser: true
                                    });
                                } else {
                                    // Send full details only to assigned bot
                                    sendMessage(senderId, message.messageId, {
                                        ...userActiveTrade
                                    });
                                }
                            }

                            if (!userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest && !userActiveTrade.roles.includes('ADMIN')) {
                                await kickPlayer(senderId, message.userId);
                            }
                            break;
                        }

                        case 'set_user_inventory': {
                            const result = await inventoryService.updateUserInventory(message);
                            const userActiveTrade = await tradeService.getUserTrade(message.userId);
                            if (result.success && message.kick && !userActiveTrade.hasTrade) {
                                await new Promise(resolve => setTimeout(resolve, 3000));
                                await kickPlayer(senderId, message.userId);
                            }
                            break;
                        }

                        case 'sync_bot_inventory': {
                            await inventoryService.syncBotInventory(message, message.availableQuantity);
                            break;
                        }

                        case 'update_item_details': {
                            await inventoryService.storeItemDetails(message);
                            break;
                        }

                        case 'update_trade_status': {
                            await tradeService.updateTradeStatus(message);

                            // Send storage_item_delivery to storage bot in same lobby
                            const storageBotId = await getConnectedStorageBot(senderId);
                            if (storageBotId && message.giveItems.length > 0) {
                                sendMessage(storageBotId, 'storage_item_delivery', { tradingBotId: senderId });
                            }

                            await new Promise(resolve => setTimeout(resolve, 3000));
                            await kickPlayer(senderId, message.userId);

                            // Delete the player assignment from bot registry after kicking
                            if (message.userId) {
                                const bot = botRegistry[senderId];
                                if (bot && bot.assignedPlayerId === message.userId) {
                                    botRegistry[senderId] = {
                                        ...bot,
                                        assignedPlayerId: undefined
                                    };
                                    console.log(`[TRADE] Released player ${message.userId} from bot ${senderId} after kick`);
                                }
                            }
                            break;
                        }

                        case 'bot_log':
                            console.log(`[BOT_LOG] ${message.botName}: ${message.message}`);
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

                // Clean up bot registry - only remove this specific bot
                if (ws.id) {
                    delete botRegistry[ws.id];
                }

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