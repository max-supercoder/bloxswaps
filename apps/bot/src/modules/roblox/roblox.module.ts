import { forwardRef, Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { SocialModule } from "../social/social.module";
import { TaskModule } from "../task/task.module";
import { RobloxBlockQueueService } from "./roblox-block-queue.service";

@Module({
  imports: [
    TaskModule,
    forwardRef(() => SocialModule),
    forwardRef(() => BotModule),
  ],
  providers: [RobloxBlockQueueService],
  exports: [RobloxBlockQueueService],
})
export class RobloxModule {}
