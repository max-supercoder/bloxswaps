import { Module } from "@nestjs/common";
import { MumuAgentService } from "./mumu-agent.service";

@Module({
  providers: [MumuAgentService],
  exports: [MumuAgentService],
})
export class MumuModule {}
