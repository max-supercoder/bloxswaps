import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class LuaConfigService {
  constructor(private readonly configService: ConfigService) {}

  getBotConfig(): string {
    const botWsUrl = this.configService.getOrThrow<string>("BOT_WS_URL");
    const botAuthToken = this.configService.get<string>("BOT_AUTH_TOKEN");

    const isDev = this.configService.get<string>("NODE_ENV") === "development";
    const config = {
      socketUrl: botWsUrl,
      authToken: botAuthToken,
    };

    // This would be injected into the Lua environment
    return `
    local HttpService = game:GetService("HttpService")
    getgenv().BotConfig = HttpService:JSONDecode('${JSON.stringify(config)}')
    getgenv().devMode = ${isDev ? "true" : "false"}`;
  }
}
