import { Module } from "@nestjs/common";
import { MumuModule } from "../mumu/mumu.module";
import { BotProvisioningService } from "./bot-provisioning.service";
import { RobloxAgentService } from "./roblox-agent.service";

@Module({
  imports: [MumuModule],
  providers: [BotProvisioningService, RobloxAgentService],
  exports: [BotProvisioningService],
})
export class ProvisioningModule {}
