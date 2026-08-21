import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { BotService } from "../../bot/bot.service";
import { HandoverRegistryService } from "../../handover/handover-registry.service";
import { InventoryService } from "../../inventory/inventory.service";
import { ItemDetailsCacheService } from "../../inventory/item-details-cache.service";
import { NotificationService } from "../../notification/notification.service";
import { SocialService } from "../../social/social.service";
import { TradeService } from "../../trade/trade.service";
import { UserService } from "../../user/user.service";
import { GameSessionManagerService } from "../game-session-manager.service";
import { TransferSessionService } from "../transfer-session.service";

@Injectable()
export class HandlerContext {
  constructor(
    readonly gameSessionManager: GameSessionManagerService,
    readonly transferSession: TransferSessionService,
    readonly handoverRegistry: HandoverRegistryService,
    readonly tradeService: TradeService,
    readonly inventoryService: InventoryService,
    readonly userService: UserService,
    readonly botService: BotService,
    readonly socialService: SocialService,
    readonly notificationService: NotificationService,
    readonly itemDetailsCache: ItemDetailsCacheService,
    readonly prisma: PrismaService,
  ) {}
}
