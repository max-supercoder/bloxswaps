import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { HandoverModule } from "../handover/handover.module";
import { ShiftSchedulerService } from "./shift-scheduler.service";

@Module({
  imports: [BotModule, HandoverModule],
  providers: [ShiftSchedulerService],
})
export class RotationModule {}
