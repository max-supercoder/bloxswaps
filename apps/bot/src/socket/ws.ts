import { TradeRole } from '@bloxswaps/database';
import { WebSocket, WebSocketServer } from 'ws';
import { getBotManager, handleSuccessfulConnection } from '../bot-management/bot.manager.js';
import { kickPlayer } from '../bot-management/socials.js';
import { botConfig } from '../config/index.js';
import { manager } from '../server.js';
import { BotWebSocket } from '../types/connection.types.js';
import { inventoryHandler } from './handlers/inventory.js';
import { tradeHandler } from './handlers/trade.js';
import { userService } from './services/user.js';
import { sendMessage, validateMessage, wsManager } from './utils/websocket.utils.js';


export class WSManager {
    constructor(wss: WebSocketServer) {
        this.initializeConnections(wss);
    }

    private initializeConnections(wss: WebSocketServer) {
        wss.on('connection', async (ws: BotWebSocket, request: any) => {
            // Bot registration and message handling
            this.setupMessageHandling(ws, wss);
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
        getBotManager().db.getAllBots().then(bots => {
            sendMessage(botId, 'bot_registration', {
                success: true,
                activeBots: bots.map(bot => bot.id)
            });

            // Notify the bot manager of successful connection
            handleSuccessfulConnection(botId, ws);

            console.log(`Bot ${botId} registered successfully (total active: ${bots.length})`);
        }).catch(error => {
            console.error(`Error fetching active bots:`, error);
        });

        return true;
    }

    private setupMessageHandling(ws: BotWebSocket, wss: WebSocketServer) {
        let isAuthenticated = false;

        ws.on('message', async (rawData: any) => {
            try {
                let message;
                try {
                    message = validateMessage(ws, rawData);
                    // validateMessage already logs the message, no need to duplicate
                } catch (error) {
                    // validateMessage already sends proper error responses
                    // No need to send additional error response here
                    return;
                }

                // Handle set_bot/authentication first
                if (message.type === 'set_bot') {
                    if (!message.authToken || message.authToken !== botConfig.botAuthToken) {
                        console.error('AUTH_FAILED', 'Authentication token is invalid or missing');
                        return ws.close(4003, 'Authentication failed');
                    }

                    isAuthenticated = true;

                    if (ws.id) {
                        console.error('BOT_ALREADY_REGISTERED', 'Bot ID already set for this connection');
                        return;
                    }
                    console.log(`[BOT] Registering bot ${message.id}`);
                    // Register the bot
                    this.registerBot(ws, message.id);
                    return;
                }

                // Require authentication for all other messages
                if (!isAuthenticated) {
                    console.error('NOT_AUTHENTICATED', 'Authentication required before sending other messages');
                    return ws.close(4003, 'Not authenticated');
                }

                // Handle other message types
                try {
                    const senderId = ws.id || 'unknown';

                    switch (message.type) {
                        case 'user_status': {
                            const userActiveTrade = await tradeHandler.userActiveTrade(message.userId);
                            const userPendingInventory = await inventoryHandler.checkPendingInventoryRequest(message.userId);
                            sendMessage(senderId, 'user_status_response', { ...userActiveTrade, ...userPendingInventory });
                            if (!userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest) {
                                await kickPlayer(senderId, message.userId);
                            }
                            break;
                        }

                        case 'set_user_inventory': {
                            console.log("set_user_inventory");
                            const result = await inventoryHandler.setUserInventory(message);
                            if (result.success) {
                                await kickPlayer(senderId, message.userId);
                            }
                            break;
                        }

                        case 'sync_bot_inventory': {
                            const result = await inventoryHandler.syncBotInventory(message);
                            if (result.success) {
                                manager.io.emit('bot_inventory_updated', { success: true });
                            }
                            break;
                        }

                        case 'update_item_details': {
                            console.log("update_item_details");
                            await inventoryHandler.storeItemDetails(message);
                            break;
                        }

                        case 'update_trade_status': {
                            await tradeHandler.updateTradeStatus(message);

                            const { status, tradeId, userId } = message;

                            if (status === 'COMPLETED') {
                                // update the user balance
                                const user = await userService.getUser(userId);

                                const balance = user.siteBalance;

                                // get the items from the trade
                                const trade = await tradeHandler.getTradeById(tradeId);

                                // giveItems = user -> site (increases user balance)
                                const giveItems = trade?.items.filter(item => item.tradeRole === TradeRole.GIVE);
                                // receiveItems = site -> user (decreases user balance)
                                const receiveItems = trade?.items.filter(item => item.tradeRole === TradeRole.RECEIVE);

                                // User gives items to site = add value to balance (using buy price)
                                const givenItemsValue = giveItems?.reduce((total, item) => 
                                    total + (item.price.buyPrice.toNumber() * item.quantity), 0) || 0;
                                
                                // User receives items from site = subtract value from balance (using sell price)
                                const receivedItemsValue = receiveItems?.reduce((total, item) => 
                                    total + (item.price.sellPrice.toNumber() * item.quantity), 0) || 0;
                                
                                // Calculate the net value change (need to convert Decimal to Number for calculation)
                                const balanceNumber = typeof balance === 'object' && 'toNumber' in balance ? 
                                    balance.toNumber() : Number(balance);
                                
                                // User balance increases when giving items, decreases when receiving items
                                const newBalance = balanceNumber + givenItemsValue - receivedItemsValue;
                                
                                // Update user's site balance in the database
                                await userService.updateUserBalance(user.id, newBalance);
                            }

                            // update the user inventory
                            await inventoryHandler.inventoryRequest(message.userId);

                            await new Promise(resolve => setTimeout(resolve, 7000));
                            await kickPlayer(senderId, message.userId);
                            break;
                        }

                        case 'bot_log':
                            console.log(`[BOT_LOG] ${message.botName}: ${message.message} at ${message.timestamp}`);
                            break;

                        default:
                            console.warn(`Unhandled message type: ${message.type}`);
                            sendMessage(ws.id || 'unknown', 'error', {
                                code: 'UNKNOWN_MESSAGE_TYPE',
                                message: `Message type '${message.type}' is not supported`
                            });
                            break;
                    }
                } catch (handlerError: any) {
                    console.error(`Handler error for ${message.type}:`, handlerError);
                    sendMessage(ws.id || 'unknown', 'error', {
                        code: 'HANDLER_ERROR',
                        message: `Error processing ${message.type}: ${handlerError.message || 'Unknown error'}`,
                        type: message.type
                    });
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