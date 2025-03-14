import { Server as SocketIOServer } from 'socket.io';
import { tradeHandler } from './handlers/trade.js';
import { inventoryHandler } from './handlers/inventory.js';
import { attemptReconnect } from '../bot-management/bot.manager.js';
import { socketConfig } from '../config/index.js';

// Define a generic acknowledgment type
type Acknowledgement<T = any> = (response: {
    success: boolean;
    error?: string;
    data?: T
}) => void;

// For backward compatibility
type TradeAcknowledgement = Acknowledgement;

export class IOManager {
    constructor(io: SocketIOServer) {
        this.initializeConnections(io);
    }

    private initializeConnections(io: SocketIOServer) {
        // Authentication middleware
        io.use(async (socket, next) => {
            try {
                const authKey = socket.handshake.auth['site-auth-key'];

                if (!socketConfig.siteAuthKey) {
                    console.error('SITE_AUTH_KEY environment variable is not set');
                    return next(new Error('Server configuration error'));
                }

                if (!authKey || authKey !== socketConfig.siteAuthKey) {
                    return next(new Error('Invalid authentication'));
                }

                next();
            } catch (error) {
                next(new Error('Authentication failed'));
            }
        });

        // Connection handler
        io.on('connection', (socket) => {
            console.log('Backend client connected:', socket.id);


            // Debug all incoming events
            socket.onAny((eventName, ...args) => {
                console.log('Received event:', eventName, args);
            });

            // Debug all outgoing events
            const emit = socket.emit;
            socket.emit = function (ev, ...args) {
                console.log('Emitting event:', ev, args);
                return emit.apply(this, [ev, ...args]);
            };

            // Register Socket.IO handlers with acknowledgment support
            socket.on('create_trade', async (userDetails, giveItems, receiveItems, ack: TradeAcknowledgement) => {
                tradeHandler.createTrade(userDetails, giveItems, receiveItems, ack);
            });

            socket.on('reconnect_bot', async (botId: string, ack?: Acknowledgement) => {
                try {
                    await attemptReconnect(botId);
                    if (ack) ack({ success: true });
                } catch (error) {
                    console.error('Bot reconnection error:', error);
                    if (ack) ack({ success: false, error: 'RECONNECTION_FAILED' });
                }
            });

            // Register item details handlers without acknowledgment
            socket.on('update_item_details', async (game: string) => {
                await inventoryHandler.updateItemDetails(game);
            });

            socket.on('get_user_inventory', async (userId: string, game: string) => {
                await inventoryHandler.getUserInventory(userId, game);
            });


            socket.on('disconnect', () => {
                console.log('Backend client disconnected:', socket.id);
            });
        });
    }
} 
