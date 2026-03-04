import { Module } from "@nestjs/common";
import { RobloxBlockQueueService } from "./roblox-block-queue.service";
import { TaskModule } from "../task/task.module";
import { SocialModule } from "../social/social.module";

@Module({
  imports: [TaskModule, SocialModule],
  providers: [RobloxBlockQueueService],
  exports: [RobloxBlockQueueService],
})
export class RobloxModule {}
