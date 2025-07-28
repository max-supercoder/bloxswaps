import { WebSocket, WebSocketServer } from 'ws';
import { getBotManager } from '../../bot-management/bot.manager.js';
import { BotWebSocket } from '../../types/connection.types.js';
import { botStateManager } from './handlers/bot-state-manager.js';
import { kickManager } from './handlers/kick.js';
import { handlerRegistry } from './handlers/registry.js';
import { ValidMessage } from './schemas/index.js';
import { inventoryService } from './services/inventory.js';
import { tradeService } from './services/trade.js';
import { formatValidationError, validateMessageUnion } from './utils/validation.utils.js';
import { wsManager } from './utils/websocket.utils.js';

/**
 * WebSocket Manager for bot communication
 * Handles WebSocket connections, authentication, and message routing
 */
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

    private setupMessageHandling(ws: BotWebSocket) {
        let isAuthenticated = false;

        ws.on('message', async (rawData: any) => {
            try {
                let message: ValidMessage;
                try {
                    // Parse the message
                    const messageStr = Buffer.from(rawData.toString()).toString('utf-8');
                    const parsedMessage = JSON.parse(messageStr);
                    
                    // Validate the message using schema validation
                    const validationResult = validateMessageUnion(parsedMessage);
                    
                    if (!validationResult.success) {
                        console.log(parsedMessage)
                        const botId = parsedMessage.botId;
                        console.error('VALIDATION_ERROR', {
                            botId,
                            error: validationResult.error,
                            details: validationResult.details ? formatValidationError(validationResult.details) : undefined,
                            parsedMessage
                        });
                        return;
                    }
                    
                    message = validationResult.data as ValidMessage;
                } catch (error: any) {
                    console.error('INVALID_MESSAGE', error);
                    return;
                }

                // Handle authentication first
                if (message.type === 'set_bot') {
                    isAuthenticated = true;
                    console.log('Bot authenticated', message.id);
                    botStateManager.createBotState(message.id);
                }

                // Require authentication for all other messages
                if (!isAuthenticated && message.type !== 'set_bot') {
                    console.error('NOT_AUTHENTICATED', 'Authentication required before sending other messages');
                    return ws.close(4003, 'Not authenticated');
                }
                
                // Create context for handlers
                const context = {
                    ws,
                    senderId: ws.id,
                    messageId: message.messageId,
                    tradeService,
                    inventoryService,
                    kickManager
                };

                // Handle the event using the registry
                try {
                    const handled = await handlerRegistry.handleEvent(message.type, message, context);
                    if (!handled) {
                        console.warn(`[WS] Unhandled event type: ${message.type}`);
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
