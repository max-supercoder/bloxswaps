import { PrismaService, RedisService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { BotService } from "../../bot/bot.service";
import { InventoryService } from "../../inventory/inventory.service";
import { ItemDetailsCacheService } from "../../inventory/item-details-cache.service";
import { NotificationService } from "../../notification/notification.service";
import { SocialService } from "../../social/social.service";
import { TradeService } from "../../trade/trade.service";
import { UserService } from "../../user/user.service";
import { GameSessionManagerService } from "../game-session-manager.service";
import { LookalikesService } from "../lookalikes.service";

@Injectable()
export class HandlerContext {
  constructor(
    readonly gameSessionManager: GameSessionManagerService,
    readonly tradeService: TradeService,
    readonly inventoryService: InventoryService,
    readonly userService: UserService,
    readonly botService: BotService,
    readonly socialService: SocialService,
    readonly notificationService: NotificationService,
    readonly itemDetailsCache: ItemDetailsCacheService,
    readonly prisma: PrismaService,
    readonly redis: RedisService,
    readonly lookalikes: LookalikesService,
  ) {}
}
