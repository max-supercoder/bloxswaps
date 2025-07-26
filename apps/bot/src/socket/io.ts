import { Server as SocketIOServer } from 'socket.io';
import { attemptReconnect } from '../bot-management/bot.manager.js';
import { socketConfig } from '../config/index.js';
import { inventoryIOHandler } from './handlers/inventory-io.js';
import { sendMessage } from './utils/websocket.utils.js';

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

            // Debug all outgoing events
            const emit = socket.emit;
            socket.emit = function (ev, ...args) {
                console.log('Emitting event:', ev, args);
                return emit.apply(this, [ev, ...args]);
            };

            // Register Socket.IO handlers with acknowledgment support
            // socket.on('create_trade', async (userId: string, giveItems: object, receiveItems: object, ack: TradeAcknowledgement) => {
            //     tradeHandler.createTrade(userId, giveItems, receiveItems, ack);
            // });

            socket.on('reconnect_bot', async (botId: string) => {
                try {
                    await attemptReconnect(botId);
                } catch (error) {
                    console.error('Bot reconnection error:', error);
                }
            });

            socket.on('update_item_details', async () => {
                await inventoryIOHandler.updateItemDetails();
            });

            socket.on('sync_available_quantity', async () => {
                await inventoryIOHandler.syncAvailableQuantity();
            });

            socket.on('recalculate_all_quantities', async () => {
                await inventoryIOHandler.recalculateAllQuantities();
            });

            socket.on('get_quantity_discrepancies', async () => {
                await inventoryIOHandler.getQuantityDiscrepancies();
            });

            socket.on('get_automated_sync_status', async () => {
                await inventoryIOHandler.getAutomatedSyncStatus();
            });

            // socket.on('inventory_request', async (userId: string) => {
            //     await inventoryHandler.inventoryRequest(userId);
            // });
            socket.on('withdraw_all_items', async (botId: string, userId: string) => {
                await sendMessage(botId, "withdraw_all_items", { botId, userId })
            });

            socket.on('update_bot_inventory', async (botId: string) => {
                await sendMessage(botId, "update_bot_inventory", { botId })
            });

            socket.on('disconnect', () => {
                console.log('Backend client disconnected:', socket.id);
            });
        });
    }
} 
