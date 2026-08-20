import { BLOXSWAPS_PROXY_URL } from "@api/src/constants/endpoints.constants";
import { RobloxClient } from "@bloxswaps/roblox";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: RobloxClient,
      useFactory: (config: ConfigService) =>
        new RobloxClient({
          proxyUrl: BLOXSWAPS_PROXY_URL,
          proxyKey: config.getOrThrow<string>("PROXY_KEY"),
        }),
      inject: [ConfigService],
    },
  ],
  exports: [RobloxClient],
})
export class RobloxClientModule {}
