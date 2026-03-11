import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { NotificationService } from "../notification/notification.service";

interface VipServerSubscription {
  active: boolean;
  expired: boolean;
  expirationDate: string;
  price: number;
  canRenew: boolean;
  hasInsufficientFunds: boolean;
  hasRecurringProfile: boolean;
  hasPriceChanged: boolean;
}

interface VipServerResponse {
  id: number;
  name: string;
  joinCode: string;
  active: boolean;
  subscription: VipServerSubscription;
  link: string;
}

interface PrivateServer {
  vipServerId: number;
  name: string;
  owner?: { id: number; name: string };
}

interface PrivateServerListResponse {
  data: PrivateServer[];
}

@Injectable()
export class VipServerService {
  private readonly logger = new Logger(VipServerService.name);
  private readonly proxyUrl: string;
  private readonly proxyKey: string;
  private readonly proxyEnabled: boolean;

  constructor(
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
  ) {
    this.proxyUrl = this.configService.get<string>(
      "PROXY_URL",
      "https://proxy.bloxswaps.com",
    );
    this.proxyKey = this.configService.get<string>("PROXY_KEY", "");
    this.proxyEnabled =
      this.configService.get<string>("PROXY_ENABLED") === "true";
  }

  private async getCsrfToken(cookie: string): Promise<string> {
    const host = "auth.roblox.com";
    try {
      await axios.post(
        this.buildUrl(host, "/v2/logout"),
        {},
        { headers: this.buildHeaders(host, cookie) },
      );
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        error.response?.headers["x-csrf-token"]
      ) {
        return error.response.headers["x-csrf-token"] as string;
      }
      throw error;
    }
    throw new Error("Failed to obtain CSRF token");
  }

  private buildUrl(host: string, path: string): string {
    if (this.proxyEnabled) return `${this.proxyUrl}${path}`;
    return `https://${host}${path}`;
  }

  private buildHeaders(
    host: string,
    cookie: string,
    csrfToken?: string,
  ): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Cookie: `.ROBLOSECURITY=${cookie}`,
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:149.0) Gecko/20100101 Firefox/149.0",
      Accept: "application/json, text/plain, */*",
      Origin: "https://www.roblox.com",
      Referer: "https://www.roblox.com/",
    };

    if (this.proxyEnabled) {
      headers.hostname = host;
      headers.PROXYKEY = this.proxyKey;
    }

    if (csrfToken) headers["X-CSRF-TOKEN"] = csrfToken;

    return headers;
  }

  /**
   * Get the bot's own VIP server ID by listing private servers and filtering by the bot's Roblox user ID.
   * @param botId The bot's Roblox user ID (stored as bot.id in the database)
   */
  async getVipServerId(
    placeId: string,
    botId: string,
    cookie: string,
  ): Promise<number> {
    const host = "games.roblox.com";
    const { data } = await axios.get<PrivateServerListResponse>(
      this.buildUrl(
        host,
        `/v1/games/${placeId}/private-servers?sortOrder=Desc&limit=50`,
      ),
      { headers: this.buildHeaders(host, cookie) },
    );

    const robloxUserId = parseInt(botId, 10);
    if (Number.isNaN(robloxUserId))
      throw new Error(
        `Invalid botId "${botId}" — expected a numeric Roblox user ID`,
      );

    const ownServer = (data?.data ?? []).find(
      (s) => s.owner?.id === robloxUserId,
    );
    if (!ownServer)
      throw new Error(
        `No VIP server owned by bot ${botId} found for placeId ${placeId}`,
      );

    return ownServer.vipServerId;
  }

  /**
   * Reset a VIP server: disable then re-enable with a new join code in one step.
   * Notifies Discord if the subscription has insufficient funds.
   */
  async resetVipServer(
    botName: string,
    vipServerId: number,
    cookie: string,
  ): Promise<{ joinCode: string }> {
    const host = "games.roblox.com";
    const csrfToken = await this.getCsrfToken(cookie);
    const url = this.buildUrl(host, `/v1/vip-servers/${vipServerId}`);
    const headers = this.buildHeaders(host, cookie, csrfToken);

    // Disable
    await axios.patch<VipServerResponse>(url, { active: false }, { headers });

    // Re-enable + new join code
    const { data } = await axios.patch<VipServerResponse>(
      url,
      { active: true, newJoinCode: true },
      { headers },
    );

    if (!data.joinCode)
      throw new Error(
        `VIP server ${vipServerId} reset succeeded but no joinCode returned`,
      );

    this.logger.log(
      `VIP server ${vipServerId} reset for bot ${botName}, new joinCode: ${data.joinCode}`,
    );

    if (!data.subscription?.hasInsufficientFunds)
      return { joinCode: data.joinCode };

    this.logger.warn(
      `Bot ${botName} VIP server has insufficient funds for renewal`,
    );
    await this.notificationService.sendDiscordNotification(
      `⚠️ **VIP Server Insufficient Funds**\nBot **${botName}** — server ID \`${vipServerId}\` cannot renew (expires ${data.subscription.expirationDate}). Please add Robux.`,
      VIP_SERVER_WEBHOOK,
    );

    return { joinCode: data.joinCode };
  }
}
