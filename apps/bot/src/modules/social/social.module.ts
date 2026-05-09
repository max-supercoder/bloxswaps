import { forwardRef, Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { PrismaModule } from "../prisma/prisma.module";
import { RobloxModule } from "../roblox/roblox.module";
import { TradeModule } from "../trade/trade.module";
import { ConcurrencyManagerService } from "./concurrency-manager.service";
import { CookieManagerService } from "./cookie-manager.service";
import { FriendRequestService } from "./friend-request.service";
import { RetryService } from "./retry.service";
import { SocialService } from "./social.service";
import { SocialErrorService } from "./social-error.service";
import { SocialHttpService } from "./social-http.service";
import { SocialNotificationService } from "./social-notification.service";
import { ThumbnailService } from "./thumbnail.service";

@Module({
  imports: [
    forwardRef(() => BotModule),
    forwardRef(() => TradeModule),
    forwardRef(() => RobloxModule),
    PrismaModule,
  ],
  providers: [
    SocialService,
    SocialHttpService,
    SocialErrorService,
    SocialNotificationService,
    ConcurrencyManagerService,
    RetryService,
    CookieManagerService,
    FriendRequestService,
    ThumbnailService,
  ],
  exports: [SocialService, CookieManagerService, ThumbnailService],
})
export class SocialModule {}
