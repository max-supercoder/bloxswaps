import { Injectable } from "@nestjs/common";
import { GameSessionManagerService } from "../game-session-manager.service";
import { TradeService } from "../../trade/trade.service";
import { InventoryService } from "../../inventory/inventory.service";
import { UserService } from "../../user/user.service";
import { BotService } from "../../bot/bot.service";
import { SocialService } from "../../social/social.service";
import { NotificationService } from "../../notification/notification.service";
import { ItemDetailsCacheService } from "../../inventory/item-details-cache.service";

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
  ) {}
}
