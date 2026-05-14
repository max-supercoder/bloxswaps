import { RobloxClient } from "@bloxswaps/roblox";
import { Global, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: RobloxClient,
      useFactory: (config: ConfigService) =>
        new RobloxClient({
          proxyUrl: config.getOrThrow<string>("PROXY_URL"),
          proxyKey: config.getOrThrow<string>("PROXY_KEY"),
        }),
      inject: [ConfigService],
    },
  ],
  exports: [RobloxClient],
})
export class RobloxClientModule {}
