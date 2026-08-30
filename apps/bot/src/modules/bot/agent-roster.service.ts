import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Bot, BotDriver } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AGENT_REGISTER_SCRIPT_PATH,
  AGENT_ROSTER_REMOTE_PATH,
} from "../../constants/bot.constants";
import { AdbService } from "./adb.service";

/**
 * Tells each emulator host which screen-trading bots it runs.
 *
 * The host cannot work this out for itself: which bots live where is a database fact, and the agent
 * needs a socket url and an auth token that only the bot service holds. Until a host has a roster,
 * register-agents.ps1 creates no tasks and every restart answers AGENT_NOT_CONFIGURED.
 */
@Injectable()
export class AgentRosterService {
  private readonly logger = new Logger(AgentRosterService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly adbService: AdbService,
    private readonly configService: ConfigService,
  ) {}

  /** Push a roster to every host that runs at least one agent bot. */
  async pushAll(): Promise<void> {
    const bots = await this.prisma.bot.findMany({
      where: { driver: BotDriver.AGENT, enabled: true },
      select: {
        id: true,
        name: true,
        ip: true,
        adbPort: true,
        linkCode: true,
        placeId: true,
      },
    });

    const hosts = new Set(bots.map((bot) => bot.ip));
    for (const ip of hosts) {
      await this.pushHost(
        ip,
        bots.filter((bot) => bot.ip === ip),
      ).catch((error) =>
        // One unreachable host must not stop the others: each is independent, and the next push
        // corrects it. Thrown per host so a caller pushing one still sees the failure.
        this.logger.error(`Failed to push agent roster to ${ip}:`, error),
      );
    }
  }

  private async pushHost(
    ip: Bot["ip"],
    bots: Array<Pick<Bot, "id" | "name" | "adbPort" | "linkCode" | "placeId">>,
  ): Promise<void> {
    const socketUrl = this.configService.getOrThrow<string>("BOT_WS_URL");
    const authToken = this.configService.get<string>("BOT_AUTH_TOKEN", "");

    // A bot with no adb port is not wired to an emulator, so there is nothing on this host to run
    // it against - shipping it would only produce an agent that exits 20 in a loop.
    const runnable = bots.filter((bot) => bot.adbPort !== null);
    const roster = {
      bots: runnable.map((bot) => ({
        botId: bot.id,
        name: bot.name,
        adbPort: String(bot.adbPort),
        socketUrl,
        authToken,
        linkCode: bot.linkCode ?? "",
        placeId: bot.placeId ?? "",
      })),
    };

    // Written locally and copied, never echoed through a remote command: the token would otherwise
    // sit in a command line, which is world-readable on the far side.
    const local = join(tmpdir(), `_roster_${ip.replace(/[^\w.-]/g, "_")}.json`);
    await writeFile(local, JSON.stringify(roster, null, 2), "utf8");
    try {
      await this.adbService.uploadToHost(ip, local, AGENT_ROSTER_REMOTE_PATH);
    } finally {
      await unlink(local).catch(() => {});
    }

    // The roster alone changes nothing: tasks are created from it, and a bot that left the roster
    // keeps running until its task is removed.
    await this.adbService.executeSshCommand(ip, [
      "powershell",
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      AGENT_REGISTER_SCRIPT_PATH,
    ]);

    this.logger.log(
      `Pushed agent roster to ${ip}: ${runnable.length} bot(s) - ${runnable
        .map((bot) => bot.name)
        .join(", ")}`,
    );
  }
}
