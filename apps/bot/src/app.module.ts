import { PrismaModule, PubSubModule, RedisModule } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BotModule } from "./modules/bot/bot.module";
import { HealthModule } from "./modules/health/health.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { MumuModule } from "./modules/mumu/mumu.module";
import { NotificationModule } from "./modules/notification/notification.module";
import { ProvisioningModule } from "./modules/provisioning/provisioning.module";
import { RobloxModule } from "./modules/roblox/roblox.module";
import { RobloxClientModule } from "./modules/roblox/roblox-client.module";
import { SocialModule } from "./modules/social/social.module";
import { SocketIoModule } from "./modules/socketio/socketio.module";
import { TaskModule } from "./modules/task/task.module";
import { TradeModule } from "./modules/trade/trade.module";
import { UserModule } from "./modules/user/user.module";
import { WebSocketModule } from "./modules/websocket/websocket.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    RedisModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        url: configService.getOrThrow<string>("REDIS_URL"),
      }),
      inject: [ConfigService],
    }),
    PubSubModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        url: configService.getOrThrow<string>("REDIS_URL"),
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    RobloxClientModule,
    NotificationModule,
    HealthModule,
    UserModule,
    BotModule,
    MumuModule,
    ProvisioningModule,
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
