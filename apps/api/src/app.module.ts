import { PrismaModule, PubSubModule, RedisModule } from "@bloxswaps/nest";
import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { AdminModule } from "./modules/admin/admin.module";
import { AffiliateModule } from "./modules/affiliate/affiliate.module";
import { AuthModule } from "./modules/auth/auth.module";
import { GiveawayModule } from "./modules/giveaway/giveaway.module";
import { HealthModule } from "./modules/health/health.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { ItemModule } from "./modules/item/item.module";
import { LeaderboardModule } from "./modules/leaderboard/leaderboard.module";
import { PriceModule } from "./modules/price/price.module";
import { RealtimeModule } from "./modules/realtime/realtime.module";
import { SettingModule } from "./modules/setting/setting.module";
import { StatModule } from "./modules/stat/stat.module";
import { TradeModule } from "./modules/trade/trade.module";

@Module({
  imports: [
    ConfigModule.forRoot(),
    ScheduleModule.forRoot(),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          url: configService.getOrThrow<string>("REDIS_URL"),
        },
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
    AuthModule,
    AffiliateModule,
    PriceModule,
    TradeModule,
    ItemModule,
    InventoryModule,
    RealtimeModule,
    SettingModule,
    AdminModule,
    GiveawayModule,
    HealthModule,
    StatModule,
    LeaderboardModule,
  ],
  providers: [{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }],
})
export class AppModule {}
