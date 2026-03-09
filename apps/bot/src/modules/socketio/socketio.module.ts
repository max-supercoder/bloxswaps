import { forwardRef, Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { WebSocketModule } from "../websocket/websocket.module";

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
