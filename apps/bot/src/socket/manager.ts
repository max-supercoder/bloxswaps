import { createRequire } from 'module';
import { Server as SocketIOServer } from 'socket.io';
import type { Server as WebSocketServerType } from 'ws';
import { server } from '../server.js';
import { BotWebSocket } from '../types/connection.types.js';
import { IOManager } from './socketio/index.js';
import { WSManager } from './ws/index.js';

// Use createRequire for CommonJS modules in ESM
const require = createRequire(import.meta.url);
const WS = require('ws');
const WebSocketServer = WS.Server;

export class ConnectionManager {
    public readonly wss: WebSocketServerType;
    public readonly io: SocketIOServer;
    private activeBots: Map<string, BotWebSocket> = new Map();
    private readonly wsManager: WSManager;
    private readonly ioManager: IOManager;

    constructor() {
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

        this.wsManager = new WSManager(this.wss);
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

    public getActiveBotById(botId: string): BotWebSocket | undefined {
        const bot = this.activeBots.get(botId);
        if (!bot) {
            console.debug(`Bot not found: ${botId}`);
        }
        return bot;
    }

    public getActiveBots(): Map<string, BotWebSocket> {
        return this.activeBots;
    }

    /**
     * Get the WebSocket manager for bot communication
     */
    public getWSManager(): WSManager {
        return this.wsManager;
    }

    /**
     * Get the Socket.IO manager for admin interface
     */
    public getIOManager(): IOManager {
        return this.ioManager;
    }

}
