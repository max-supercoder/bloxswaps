import { Server as HTTPServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { socketConfig } from "../../config/index.js";
// wsManager will be imported dynamically to avoid circular dependencies
import { botHandlers } from "./handlers/bot.js";
import { inventoryHandlers } from "./handlers/inventory.js";

/**
 * Socket.IO Manager for Admin Panel Communication
 * Handles real-time communication with the admin interface
 */
export class SocketIOManager {
  public io: SocketIOServer;

  constructor(server: HTTPServer) {
    // Initialize Socket.IO server
    this.io = new SocketIOServer(server, {
      cors: {
        origin: socketConfig.allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true,
      },
      path: "/socket.io/",
      transports: ["websocket", "polling"],
    });

    this.setupEventHandlers();
    console.log("[SOCKETIO_MANAGER] Socket.IO server initialized");
  }

  /**
   * Set up Socket.IO event handlers
   */
  private setupEventHandlers(): void {
    this.io.on("connection", (socket) => {
      console.log(`[SOCKETIO] Admin client connected: ${socket.id}`);

      // Register handlers
      this.registerInventoryHandlers(socket);
      this.registerBotHandlers(socket);

      // Handle disconnection
      socket.on("disconnect", (reason) => {
        console.log(`[SOCKETIO] Admin client disconnected: ${socket.id}, reason: ${reason}`);
      });

      // Handle errors
      socket.on("error", (error) => {
        console.error(`[SOCKETIO] Socket error for ${socket.id}:`, error);
      });
    });
  }

  /**
   * Register inventory-related event handlers
   */
  private registerInventoryHandlers(socket: any): void {
    // Bot inventory management
    socket.on("getBotInventory", inventoryHandlers.getBotInventory);
    socket.on("syncBotInventory", inventoryHandlers.syncBotInventory);
    socket.on("syncAllBotInventories", inventoryHandlers.syncAllBotInventories);
    socket.on("syncAvailableQuantity", inventoryHandlers.syncAvailableQuantity);
    socket.on("triggerItemDetailsSync", inventoryHandlers.triggerItemDetailsSync);

    // User inventory management
    socket.on("getUserInventory", inventoryHandlers.getUserInventory);

    // Automated sync
    socket.on("getAutomatedSyncStatus", inventoryHandlers.getAutomatedSyncStatus);
    socket.on("toggleAutomatedSync", inventoryHandlers.toggleAutomatedSync);

    console.log(`[SOCKETIO] Registered inventory handlers for ${socket.id}`);
  }

  /**
   * Register bot management event handlers
   */
  private registerBotHandlers(socket: any): void {
    socket.on("restartBot", botHandlers.restartBot);

    console.log(`[SOCKETIO] Registered bot handlers for ${socket.id}`);
  }

  /**
   * Broadcast message to all connected admin clients
   */
  public broadcast(event: string, data: any): void {
    this.io.emit(event, data);
  }

  /**
   * Send message to specific admin client
   */
  public sendToClient(socketId: string, event: string, data: any): void {
    this.io.to(socketId).emit(event, data);
  }

  /**
   * Get number of connected admin clients
   */
  public getConnectedClients(): number {
    return this.io.engine.clientsCount;
  }

  /**
   * Close Socket.IO server
   */
  public close(): void {
    this.io.close();
    console.log("[SOCKETIO_MANAGER] Socket.IO server closed");
  }
}

// Export singleton instance (will be initialized in server.ts)
export let socketIOManager: SocketIOManager;
