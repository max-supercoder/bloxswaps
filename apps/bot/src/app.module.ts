import { PrismaModule, PubSubModule, RedisModule } from "@bloxswaps/nest";
import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BotModule } from "./modules/bot/bot.module";
import { HandoverModule } from "./modules/handover/handover.module";
import { HealthModule } from "./modules/health/health.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { NotificationModule } from "./modules/notification/notification.module";
import { RobloxModule } from "./modules/roblox/roblox.module";
import { RobloxClientModule } from "./modules/roblox/roblox-client.module";
import { RotationModule } from "./modules/rotation/rotation.module";
import { SocialModule } from "./modules/social/social.module";
import { SocketIoModule } from "./modules/socketio/socketio.module";
import { TaskModule } from "./modules/task/task.module";
import { TradeModule } from "./modules/trade/trade.module";
import { UserModule } from "./modules/user/user.module";
import { WebSocketModule } from "./modules/websocket/websocket.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: { url: configService.getOrThrow<string>("REDIS_URL") },
      }),
    }),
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
    SocialModule,
    TaskModule,
    TradeModule,
    InventoryModule,
    RobloxModule,
    WebSocketModule,
    HandoverModule,
    RotationModule,
    SocketIoModule,
  ],
})
export class AppModule {}
