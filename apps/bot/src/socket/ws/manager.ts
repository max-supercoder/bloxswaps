import { WebSocket, WebSocketServer } from 'ws';
import { getBotManager } from '../../bot-management/core/bot.manager.js';
import { BotWebSocket } from '../../types/connection.types.js';
import { kickManager } from './handlers/kick.js';
import { handlerRegistry } from './handlers/registry.js';
import { ValidMessage } from './schemas/index.js';
import { inventoryService } from './services/inventory.js';
import { tradeService } from './services/trade.js';
import { botCommunicationManager } from './utils/bot-communication-manager.js';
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

        // Set up periodic cleanup for expired operations
        this.setupPeriodicCleanup();
    }

    private setupPeriodicCleanup() {
        // Clean up expired operations every 30 seconds
        setInterval(async () => {
            try {
                botCommunicationManager.cleanupExpiredOperations();
                
                const pendingCount = botCommunicationManager.getPendingOperationsCount();
                // Only log if there are many pending operations or in development
                if (pendingCount > 20 || (process.env.NODE_ENV === 'development' && pendingCount > 5)) {
                    console.log(`[CLEANUP] ${pendingCount} pending operations remaining`);
                }
            } catch (error) {
                console.error('[CLEANUP] Error during periodic cleanup:', error);
            }
        }, 30000); // 30 seconds
    }

    private setupMessageHandling(ws: BotWebSocket) {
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

                // Handle bot action responses with messageId FIRST (highest priority)
                if (message.messageId && message.type === 'bot_action_response') {
                    botCommunicationManager.handleResponse(message.messageId, message);
                    return;
                }

                // Only log in development mode
                if (process.env.NODE_ENV === 'development') {
                    console.log(`[WS_MANAGER] Handling message: ${message.type}`, message);
                }

                // Check authentication for all messages except on_connect
                if (!ws.id && message.type !== 'on_connect') {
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
                    if (!handled && process.env.NODE_ENV === 'development') {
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
