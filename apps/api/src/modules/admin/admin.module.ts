import { Module } from "@nestjs/common";
import { ContentModule } from "../content/content.module";
import { GiveawayModule } from "../giveaway/giveaway.module";
import { ItemModule } from "../item/item.module";
import { PriceModule } from "../price/price.module";
import { SettingModule } from "../setting/setting.module";
import { TradeModule } from "../trade/trade.module";
import { TransactionModule } from "../transaction/transaction.module";
import { UserModule } from "../user/user.module";
import { AuthorAdminController } from "./author.admin.controller";
import { BannerAdminController } from "./banner.admin.controller";
import { CategoryAdminController } from "./category.admin.controller";
import { ContentOverviewAdminController } from "./content-overview.admin.controller";
import { GiveawayAdminController } from "./giveaway.admin.controller";
import { ItemAdminController } from "./item.admin.controller";
import { ItemGroupAdminController } from "./item-group.admin.controller";
import { MediaAdminController } from "./media.admin.controller";
import { PageAdminController } from "./page.admin.controller";
import { PostAdminController } from "./post.admin.controller";
import { PriceAdminController } from "./price.admin.controller";
import { RedirectAdminController } from "./redirect.admin.controller";
import { SettingAdminController } from "./setting.admin.controller";
import { TagAdminController } from "./tag.admin.controller";
import { TradeAdminController } from "./trade.admin.controller";
import { TransactionAdminController } from "./transaction.admin.controller";
import { UserAdminController } from "./user.admin.controller";

@Module({
  imports: [
    UserModule,
    PriceModule,
    TradeModule,
    SettingModule,
    TransactionModule,
    ItemModule,
    GiveawayModule,
    ContentModule,
  ],
  controllers: [
    UserAdminController,
    PriceAdminController,
    TradeAdminController,
    SettingAdminController,
    TransactionAdminController,
    ItemAdminController,
    ItemGroupAdminController,
    GiveawayAdminController,
    MediaAdminController,
    PostAdminController,
    PageAdminController,
    CategoryAdminController,
    TagAdminController,
    BannerAdminController,
    AuthorAdminController,
    RedirectAdminController,
    ContentOverviewAdminController,
  ],
})
export class AdminModule {}
