import { Server as SocketIOServer } from 'socket.io';
import { tradeHandler } from './handlers/trade.js';
import { inventoryHandler } from './handlers/inventory.js';
import { BotManager } from '../bot-management/bot.manager.js';


export class IOManager {
    constructor(io: SocketIOServer) {
        this.initializeConnections(io);
    }

    private initializeConnections(io: SocketIOServer) {
        // Authentication middleware
        io.use(async (socket, next) => {
            try {
                const authKey = socket.handshake.auth['site-auth-key'];
                
                if (!process.env.SITE_AUTH_KEY) {
                    console.error('SITE_AUTH_KEY environment variable is not set');
                    return next(new Error('Server configuration error'));
                }

                if (!authKey || authKey !== process.env.SITE_AUTH_KEY) {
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
            console.log('Number of connected clients:', io.engine.clientsCount);
            
            // Debug all incoming events
            socket.onAny((eventName, ...args) => {
                console.log('Received event:', eventName, args);
            }); 
            
            // Debug all outgoing events
            const emit = socket.emit;
            socket.emit = function(ev, ...args) {
                console.log('Emitting event:', ev, args);
                return emit.apply(this, [ev, ...args]);
            };
            
            // Register Socket.IO handlers
            tradeHandler.createTrade(socket);
            socket.on('reconnect_bot', async (botId: string) => {
                await BotManager.attemptReconnect(botId);
            });

            // Register update_item_details handler
            socket.on('update_item_details', async () => {
                await inventoryHandler.updateItemDetails();
            });

            socket.on('get_user_inventory', async (userId: string) => {
                await inventoryHandler.getUserInventory(userId);
            });

            socket.on('disconnect', () => {
                console.log('Backend client disconnected:', socket.id);
            });
        });
    }
} 
