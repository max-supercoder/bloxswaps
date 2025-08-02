import { ClassSerializerInterceptor, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { AuthModule } from './modules/auth/auth.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ItemsModule } from './modules/item/item.module';
import { PriceModule } from './modules/price/price.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { TradeModule } from './modules/trade/trade.module';
import { HealthModule } from './modules/health/health.module';
import { AffiliateModule } from './modules/affiliate/affiliate.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AdminModule } from './modules/admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot(),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    AffiliateModule,
    PriceModule,
    TradeModule,
    ItemsModule,
    InventoryModule,
    SettingsModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
  ],
})
export class AppModule {}
