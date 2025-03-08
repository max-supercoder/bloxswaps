import { WebSocketServer } from 'ws';
import { BotWebSocket } from '../types/connection.types.js';
import { inventoryHandler } from './handlers/inventory.js';
import { tradeHandler } from './handlers/trade.js';
import { validateMessage, sendResponse, sendErrorResponse } from './utils/websocket.utils.js';
import { attemptReconnect, handleSuccessfulConnection } from '../bot-management/bot.manager.js';

export class WSManager {
    constructor(wss: WebSocketServer, private activeBots: Map<string, BotWebSocket>) {
        this.initializeConnections(wss);
    }

    private initializeConnections(wss: WebSocketServer) {
        wss.on('connection', async (ws: BotWebSocket, request: any) => {
            console.log('New WebSocket connection established');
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
        const existingBot = this.activeBots.get(botId);
        if (existingBot) {
            existingBot.close(4009, 'Duplicate connection');
            this.activeBots.delete(botId);
        }

        ws.id = botId;
        this.activeBots.set(botId, ws);
        
        // Send confirmation to the bot with list of active bots
        sendResponse(ws, 'bot_registration', {
            success: true,
            activeBots: Array.from(this.activeBots.keys())
        });
        
        // Notify the bot manager of successful connection
        handleSuccessfulConnection(botId);
        
        console.log(`Bot ${botId} registered successfully (total active: ${this.activeBots.size})`);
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
                    if (!message.authToken || message.authToken !== process.env.BOT_AUTH_TOKEN) {
                        sendErrorResponse(ws, 'AUTH_FAILED', 'Authentication token is invalid or missing');
                        return ws.close(4003, 'Authentication failed');
                    }

                    isAuthenticated = true;
                    
                    if (ws.id) {
                        sendErrorResponse(ws, 'BOT_ALREADY_REGISTERED', 'Bot ID already set for this connection');
                        return;
                    }

                    // Register the bot
                    this.registerBot(ws, message.id);
                    return;
                }

                // Require authentication for all other messages
                if (!isAuthenticated) {
                    sendErrorResponse(ws, 'NOT_AUTHENTICATED', 'Authentication required before sending other messages');
                    return ws.close(4003, 'Not authenticated');
                }

                // Handle other message types
                try {
                    switch (message.type) {
                        case 'set_user_inventory':
                            await inventoryHandler.setUserInventory(ws,message);
                            break;

                        case 'sync_bot_inventory':
                            await inventoryHandler.syncBotInventory(message);
                            break;

                        case 'update_item_details':
                            await inventoryHandler.storeItemDetails(message);
                            break;

                        case 'get_next_trade':
                            await tradeHandler.nextTrade(ws, message);
                            break;

                        case 'update_trade_status':
                            await tradeHandler.updateTradeStatus(ws, message);
                            break;

                        case 'trade_log':
                            console.log(`[TRADE_LOG] ${ws.id || 'unknown'}: ${message.message}`);
                            break;
                        
                        default:
                            console.warn(`Unhandled message type: ${message.type}`);
                            sendErrorResponse(ws, 'UNKNOWN_MESSAGE_TYPE', `Message type '${message.type}' is not supported`);
                            break;
                    }
                } catch (handlerError: any) {
                    console.error(`Handler error for ${message.type}:`, handlerError);
                    sendErrorResponse(ws, 'HANDLER_ERROR', 
                        `Error processing ${message.type}: ${handlerError.message || 'Unknown error'}`,
                        { type: message.type }
                    );
                }
            } catch (error: any) {
                console.error('Message handling error:', error);
                // Send a general error response if WebSocket is still open
                if (ws.readyState === WebSocket.OPEN) {
                    sendErrorResponse(ws, 'INTERNAL_ERROR', 
                        `Internal server error: ${error.message || 'Unknown error'}`
                    );
                }
            }
        });

        // Update BotWebSocket interface to include authentication state
        ws.isAuthenticated = false;
        
        // Handle connection close
        ws.on('close', async (code: number, reason: string) => {
            if (ws.id) {
                console.info(`Bot ${ws.id} disconnected with code ${code}: ${reason || 'No reason provided'}`);
                try {
                    this.activeBots.delete(ws.id);
                    // Use the bot manager to handle disconnection
                    await attemptReconnect(ws.id);
                } catch (error) {
                    console.error(`Error reconnecting bot ${ws.id}:`, error);
                }
            } else {
                console.info(`Unidentified connection closed with code ${code}: ${reason || 'No reason provided'}`);
            }
        });

        // Handle errors
        ws.on('error', async (error: any) => {
            console.error(`WebSocket error ${ws.id ? `for bot ${ws.id}` : ''}:`, error);
            if (ws.id) {
                this.activeBots.delete(ws.id);
            }
        });
    }
} 
