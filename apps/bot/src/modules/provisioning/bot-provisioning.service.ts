import { Prisma } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import { Injectable, Logger } from "@nestjs/common";
import { MumuAgentService } from "../mumu/mumu-agent.service";
import { RobloxAgentService } from "./roblox-agent.service";

export interface RegisterBotInput {
  username: string;
  password: string;
  ip: string;
  placeId?: string;
  lobbyOwner?: boolean;
}

export interface RegisterBotResult {
  botId: string;
  name: string;
  ip: string;
  adbPort: number;
  cloneIndex: string;
}

/**
 * End-to-end bot provisioning: browser-login → persist bot info + cookie →
 * clone the host's template emulator → finalize the Bot row so the next health
 * check starts it. Account credentials are used only to obtain the cookie and
 * are never persisted.
 */
@Injectable()
export class BotProvisioningService {
  private readonly logger = new Logger(BotProvisioningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly roblox: RobloxClient,
    private readonly robloxAgent: RobloxAgentService,
    private readonly mumuAgent: MumuAgentService,
  ) {}

  async registerBot(input: RegisterBotInput): Promise<RegisterBotResult> {
    const { username, password, ip, placeId, lobbyOwner = false } = input;
    if (!username || !password || !ip)
      throw new Error("username, password and ip are required");

    // 1. Browser login — credentials are used here and then dropped.
    const { cookie } = await this.robloxAgent.login(ip, username, password);

    // 2. Resolve the bot's identity from the cookie (authoritative id + name).
    const user = await this.roblox.getAuthenticatedUser(cookie);
    const botId = String(user.id);

    const headshots = await this.roblox.getUserHeadshots([user.id]);

    // 3. Persist bot info + cookie, disabled until the emulator is ready.
    // A bare create (no prior findUnique) keeps the duplicate check atomic.
    try {
      await this.prisma.bot.create({
        data: {
          id: botId,
          name: user.name,
          image: headshots.get(user.id),
          ip,
          placeId,
          lobbyOwner,
          enabled: false,
          cookie: { create: { cookie } },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new Error(`Bot ${user.name} (${botId}) is already registered`);
      throw error;
    }
    this.logger.log(
      `Registered bot ${user.name} (${botId}) — cloning emulator`,
    );

    // 4. Clone the host's template emulator and name it after the bot.
    const clone = await this.mumuAgent.cloneTemplate(ip, {
      name: user.name,
      launch: true,
    });
    if (!clone.adbPort)
      throw new Error(
        `Clone for bot ${botId} has no adbPort — emulator did not launch; Bot row left disabled`,
      );

    // 5. Finalize — record the ADB port and enable so the next check starts it.
    await this.prisma.bot.update({
      where: { id: botId },
      data: { adbPort: clone.adbPort, enabled: true },
    });
    this.logger.log(
      `Bot ${user.name} (${botId}) provisioned → ${ip}:${clone.adbPort} (VM ${clone.cloneIndex})`,
    );

    return {
      botId,
      name: user.name,
      ip,
      adbPort: clone.adbPort,
      cloneIndex: clone.cloneIndex,
    };
  }
}
