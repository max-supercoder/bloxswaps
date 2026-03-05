import { Module, forwardRef } from "@nestjs/common";
import { SocketIoGateway } from "./socketio.gateway";
import { BotSocketIoHandler } from "./handlers/bot-socketio.handler";
import { InventorySocketIoHandler } from "./handlers/inventory-socketio.handler";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { WebSocketModule } from "../websocket/websocket.module";

@Module({
  imports: [
    forwardRef(() => BotModule),
    forwardRef(() => InventoryModule),
    forwardRef(() => WebSocketModule),
  ],
  providers: [SocketIoGateway, BotSocketIoHandler, InventorySocketIoHandler],
  exports: [SocketIoGateway],
})
export class SocketIoModule {}
