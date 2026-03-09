import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";
import { type Socket, Server as SocketIOServer } from "socket.io";
import { BotSocketIoHandler } from "./handlers/bot-socketio.handler";
import { InventorySocketIoHandler } from "./handlers/inventory-socketio.handler";

/**
 * Socket.IO Gateway for Admin Panel Communication
 * Handles real-time communication with the admin interface
 */
@Injectable()
export class SocketIoGateway implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SocketIoGateway.name);
  public io!: SocketIOServer;

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly configService: ConfigService,
    private readonly botSocketIoHandler: BotSocketIoHandler,
    private readonly inventorySocketIoHandler: InventorySocketIoHandler,
  ) {}

  onModuleInit(): void {
    const server = this.httpAdapterHost.httpAdapter.getHttpServer();

    const allowedOriginsRaw = this.configService.get<string>("ALLOWED_ORIGINS");
    const allowedOrigins = allowedOriginsRaw
      ? allowedOriginsRaw.split(",")
      : [
          "http://localhost:3000",
          "http://localhost:5173",
          "https://firecamp.dev",
        ];

    this.io = new SocketIOServer(server, {
      cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true,
      },
      path: "/socket.io/",
      transports: ["websocket", "polling"],
    });

    this.setupEventHandlers();
    this.logger.log("Socket.IO server initialized");
  }

  onModuleDestroy(): void {
    if (this.io) {
      this.io.close();
      this.logger.log("Socket.IO server closed");
    }
  }

  /**
   * Set up Socket.IO event handlers
   */
  private setupEventHandlers(): void {
    this.io.on("connection", (socket: Socket) => {
      this.logger.log(`Admin client connected: ${socket.id}`);

      // Register handlers
      this.registerInventoryHandlers(socket);
      this.registerBotHandlers(socket);

      // Handle disconnection
      socket.on("disconnect", (reason: string) => {
        this.logger.log(
          `Admin client disconnected: ${socket.id}, reason: ${reason}`,
        );
      });

      // Handle errors
      socket.on("error", (error: Error) => {
        this.logger.error(`Socket error for ${socket.id}:`, error);
      });
    });
  }

  /**
   * Register inventory-related event handlers
   */
  private registerInventoryHandlers(socket: Socket): void {
    // Bot inventory management
    socket.on("getBotInventory", this.inventorySocketIoHandler.getBotInventory);
    socket.on(
      "syncBotInventory",
      this.inventorySocketIoHandler.syncBotInventory,
    );
    socket.on(
      "syncAllBotInventories",
      this.inventorySocketIoHandler.syncAllBotInventories,
    );
    socket.on(
      "syncAvailableQuantity",
      this.inventorySocketIoHandler.syncAvailableQuantity,
    );
    socket.on(
      "triggerItemDetailsSync",
      this.inventorySocketIoHandler.triggerItemDetailsSync,
    );

    // User inventory management
    socket.on(
      "getUserInventory",
      this.inventorySocketIoHandler.getUserInventory,
    );

    // Automated sync
    socket.on(
      "getAutomatedSyncStatus",
      this.inventorySocketIoHandler.getAutomatedSyncStatus,
    );
    socket.on(
      "toggleAutomatedSync",
      this.inventorySocketIoHandler.toggleAutomatedSync,
    );

    this.logger.log(`Registered inventory handlers for ${socket.id}`);
  }

  /**
   * Register bot management event handlers
   */
  private registerBotHandlers(socket: Socket): void {
    socket.on("restartBot", this.botSocketIoHandler.restartBot);
    socket.on("resetVipServer", this.botSocketIoHandler.resetVipServer);

    this.logger.log(`Registered bot handlers for ${socket.id}`);
  }

  /**
   * Broadcast message to all connected admin clients
   */
  public broadcast(event: string, data: unknown): void {
    this.io.emit(event, data);
  }

  /**
   * Send message to specific admin client
   */
  public sendToClient(socketId: string, event: string, data: unknown): void {
    this.io.to(socketId).emit(event, data);
  }

  /**
   * Get number of connected admin clients
   */
  public getConnectedClients(): number {
    return this.io.engine.clientsCount;
  }
}
