import { forwardRef, Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { ProvisioningModule } from "../provisioning/provisioning.module";
import { RobloxModule } from "../roblox/roblox.module";
import { SocialModule } from "../social/social.module";
import { TradeModule } from "../trade/trade.module";
import { WebSocketModule } from "../websocket/websocket.module";
import { BotSocketIoHandler } from "./handlers/bot-socketio.handler";
import { InventorySocketIoHandler } from "./handlers/inventory-socketio.handler";
import { ProvisioningSocketIoHandler } from "./handlers/provisioning-socketio.handler";
import { SocketIoGateway } from "./socketio.gateway";

@Module({
  imports: [
    forwardRef(() => BotModule),
    forwardRef(() => InventoryModule),
    forwardRef(() => TradeModule),
    forwardRef(() => WebSocketModule),
    RobloxModule,
    forwardRef(() => SocialModule),
    ProvisioningModule,
  ],
  providers: [
    SocketIoGateway,
    BotSocketIoHandler,
    InventorySocketIoHandler,
    ProvisioningSocketIoHandler,
  ],
  exports: [SocketIoGateway],
})
export class SocketIoModule {}
