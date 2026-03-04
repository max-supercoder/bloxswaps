import { Module } from "@nestjs/common";
import { BotService } from "./bot.service";
import { BotDatabaseService } from "./bot-database.service";
import { AdbService } from "./adb.service";
import { MessagingService } from "./messaging.service";
import { LuaConfigService } from "./lua-config.service";
import { VipServerService } from "./vip-server.service";

@Module({
  providers: [BotService, BotDatabaseService, AdbService, MessagingService, LuaConfigService, VipServerService],
  exports: [BotService, BotDatabaseService, MessagingService, LuaConfigService, VipServerService],
})
export class BotModule {}
