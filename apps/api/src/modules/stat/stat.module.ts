import { ItemQuantityService } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { ItemModule } from "../item/item.module";
import { ItemStockSnapshotService } from "./item-stock-snapshot.service";
import { StatController } from "./stat.controller";
import { StatService } from "./stat.service";
import { StatSnapshotService } from "./stat-snapshot.service";

@Module({
  controllers: [StatController],
  providers: [
    StatSnapshotService,
    StatService,
    ItemStockSnapshotService,
    ItemQuantityService,
  ],
  imports: [ItemModule],
  exports: [StatService],
})
export class StatModule {}
