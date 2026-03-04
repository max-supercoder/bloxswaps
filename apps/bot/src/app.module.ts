import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { HealthModule } from "./modules/health/health.module";
import { PrismaModule } from "./modules/prisma/prisma.module";
import { NotificationModule } from "./modules/notification/notification.module";
import { UserModule } from "./modules/user/user.module";
import { BotModule } from "./modules/bot/bot.module";
import { SocialModule } from "./modules/social/social.module";
import { TaskModule } from "./modules/task/task.module";
import { TradeModule } from "./modules/trade/trade.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { RobloxModule } from "./modules/roblox/roblox.module";
import { WebSocketModule } from "./modules/websocket/websocket.module";
import { SocketIoModule } from "./modules/socketio/socketio.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    NotificationModule,
    HealthModule,
    UserModule,
    BotModule,
    SocialModule,
    TaskModule,
    TradeModule,
    InventoryModule,
    RobloxModule,
    WebSocketModule,
    SocketIoModule,
  ],
})
export class AppModule {}
