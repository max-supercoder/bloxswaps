import { forwardRef, Module } from "@nestjs/common";
import { SocialModule } from "../social/social.module";
import { TaskModule } from "../task/task.module";
import { RobloxBlockQueueService } from "./roblox-block-queue.service";

@Module({
  imports: [TaskModule, forwardRef(() => SocialModule)],
  providers: [RobloxBlockQueueService],
  exports: [RobloxBlockQueueService],
})
export class RobloxModule {}
