import { Module, forwardRef } from "@nestjs/common";
import { SocketIoGateway } from "./socketio.gateway";
import { BotSocketIoHandler } from "./handlers/bot-socketio.handler";
import { InventorySocketIoHandler } from "./handlers/inventory-socketio.handler";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { WebSocketModule } from "../websocket/websocket.module";
import { TradeModule } from "../trade/trade.module";
import { RobloxModule } from "../roblox/roblox.module";

@Module({
  imports: [
    forwardRef(() => BotModule),
    forwardRef(() => InventoryModule),
    forwardRef(() => TradeModule),
    forwardRef(() => WebSocketModule),
    RobloxModule,
  ],
  providers: [SocketIoGateway, BotSocketIoHandler, InventorySocketIoHandler],
  exports: [SocketIoGateway],
})
export class SocketIoModule {}
