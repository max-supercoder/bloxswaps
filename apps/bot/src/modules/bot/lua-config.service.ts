import type { Bot } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class LuaConfigService {
  constructor(private readonly configService: ConfigService) {}

  // `role` tells index.luau which half of the bot to start. A lobby bot never
  // loads the trade modules, so it must not run the trade bootstrap or advertise
  // itself as tradeable.
  getBotConfig(lobbyOwner: Bot["lobbyOwner"]): string {
    const botWsUrl = this.configService.getOrThrow<string>("BOT_WS_URL");
    const botAuthToken = this.configService.get<string>("BOT_AUTH_TOKEN");

    const isDev = this.configService.get<string>("NODE_ENV") === "development";
    const config = {
      socketUrl: botWsUrl,
      authToken: botAuthToken,
      role: lobbyOwner ? "lobby" : "trade",
    };

    // This would be injected into the Lua environment
    return `
    local HttpService = game:GetService("HttpService")
    getgenv().BotConfig = HttpService:JSONDecode('${JSON.stringify(config)}')
    getgenv().devMode = ${isDev ? "true" : "false"}`;
  }
}
