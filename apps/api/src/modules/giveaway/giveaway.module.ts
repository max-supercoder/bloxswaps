import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { UserModule } from "../user/user.module";
import { GiveawayConsumer } from "./giveaway.consumer";
import { GiveawayController } from "./giveaway.controller";
import { GiveawayService } from "./giveaway.service";

@Module({
  imports: [
    BullModule.registerQueue({
      name: "giveaway",
    }),
    UserModule,
  ],
  exports: [GiveawayService],
  controllers: [GiveawayController],
  providers: [GiveawayService, GiveawayConsumer],
})
export class GiveawayModule {}
