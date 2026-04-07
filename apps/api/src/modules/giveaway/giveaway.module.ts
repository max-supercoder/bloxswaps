import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { GiveawayController } from "./giveaway.controller";
import { GiveawayService } from "./giveaway.service";

@Module({
  imports: [
    BullModule.registerQueue({
      name: "giveaway",
    }),
  ],
  exports: [GiveawayService],
  controllers: [GiveawayController],
  providers: [GiveawayService],
})
export class GiveawayModule {}
