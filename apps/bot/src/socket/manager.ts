import { PrismaClient } from '@prisma/client';
import { Server as SocketIOServer } from 'socket.io';
import { WebSocketServer } from 'ws';
import { BotWebSocket } from '../types/connection.types.js';
import { server } from '../server.js';
import { WSManager } from './ws.js';
import { IOManager } from './io.js';


export class ConnectionManager {
    public readonly wss: WebSocketServer;
    public readonly io: SocketIOServer;
    private activeBots: Map<string, BotWebSocket> = new Map();
    private wsManager: WSManager;
    private ioManager: IOManager;

    constructor(prisma: PrismaClient) {
        // WebSocket server configuration with performance optimizations
        this.wss = new WebSocketServer({ 
            server, 
            path: '/bot',
            perMessageDeflate: {
                zlibDeflateOptions: {
                    level: 1  // Fastest compression
                },
                clientNoContextTakeover: true,
                serverNoContextTakeover: true
            },
            clientTracking: true,
            maxPayload: 1024 * 1024, // 1MB limit
        });
        
        // Socket.IO configuration with performance optimizations
        this.io = new SocketIOServer(server, { 
            cors: {
                origin: "*",
                methods: ["GET", "POST"],
                credentials: true
            },
            transports: ['websocket', 'polling'], // Prefer WebSocket only
            connectTimeout: 45000,
            pingTimeout: 30000,
            pingInterval: 25000,
            maxHttpBufferSize: 1e6, // 1MB
            perMessageDeflate: true,
            httpCompression: true
        });

        this.wsManager = new WSManager(this.wss, this.activeBots);
        this.ioManager = new IOManager(this.io);

        // Efficient error handling
        this.io.engine.on("connection_error", (err) => {
            console.error('Connection error:', {
                code: err.code,
                message: err.message,
                context: err.context
            });
        });
    }

    public getBotById(botId: string): BotWebSocket | undefined {
        const bot = this.activeBots.get(botId);
        if (!bot) {
            console.debug(`Bot not found: ${botId}`);
        }
        return bot;
    }

    public getActiveBots(): Map<string, BotWebSocket> {
        console.debug(`Active bots count: ${this.activeBots.size}`);
        return this.activeBots;
    }

}
