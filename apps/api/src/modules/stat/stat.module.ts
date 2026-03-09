import { Module } from "@nestjs/common";
import { ItemModule } from "../item/item.module";
import { StatController } from "./stat.controller";
import { StatService } from "./stat.service";
import { StatSnapshotService } from "./stat-snapshot.service";

@Module({
  controllers: [StatController],
  providers: [StatSnapshotService, StatService],
  imports: [ItemModule],
})
export class StatModule {}
