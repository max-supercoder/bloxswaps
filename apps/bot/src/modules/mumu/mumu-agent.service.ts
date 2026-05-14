import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";
import { describeAgentError } from "../../common/utils/agent-error";

// MuMuManager.exe is local-only, so every VPS runs a @bloxswaps/mumu-agent on
// the same port — the agent URL for any host is derived from its IP.
const DEFAULT_AGENT_PORT = 7766;

// Cloning copies a multi-GB data disk and may launch + wait for Android boot.
const CLONE_REQUEST_TIMEOUT_MS = 6 * 60_000;

// The bot's view of the mumu-agent's /clone response — the agent owns the
// canonical type; this re-declares the HTTP contract on the consumer side.
export interface CloneEmulatorResult {
  sourceIndex: string;
  cloneIndex: string;
  identity: Record<string, string>;
  launched: boolean;
  adbHostIp?: string;
  adbPort?: number;
}

/**
 * Talks to the per-VPS @bloxswaps/mumu-agent over HTTP to clone the emulators
 * bots run on. Cloning preserves the source's device identity (brand, model,
 * network-access-model, IMEI) so the Delta key that travels with the copied
 * disk stays valid.
 */
@Injectable()
export class MumuAgentService {
  private readonly logger = new Logger(MumuAgentService.name);
  private readonly agentPort: number;
  private readonly agentKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    const portRaw = this.configService.get<string>("MUMU_AGENT_PORT");
    this.agentPort = portRaw ? Number(portRaw) : DEFAULT_AGENT_PORT;
    this.agentKey = this.configService.get<string>("MUMU_AGENT_KEY", "");
  }

  /**
   * Clone the emulator an existing bot runs on. Returns the new VM's index and
   * ADB endpoint (the endpoint is only populated once the clone has launched).
   */
  async cloneEmulator(
    botId: string,
    launch = true,
  ): Promise<CloneEmulatorResult> {
    const bot = await this.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);
    if (!bot.adbPort)
      throw new Error(`Bot ${botId} has no adbPort — cannot resolve source VM`);

    this.logger.log(`Cloning emulator for bot ${botId} via agent at ${bot.ip}`);

    try {
      const { data } = await axios.post<CloneEmulatorResult>(
        `${this.agentUrl(bot.ip)}/clone`,
        { sourceAdbPort: bot.adbPort, launch },
        {
          headers: { "x-agent-key": this.requireAgentKey() },
          timeout: CLONE_REQUEST_TIMEOUT_MS,
        },
      );

      this.logger.log(
        `Cloned bot ${botId} → VM ${data.cloneIndex} (${bot.ip}:${data.adbPort ?? "stopped"})`,
      );
      return data;
    } catch (error) {
      throw describeAgentError(error, "mumu-agent", `clone for bot ${botId}`);
    }
  }

  /**
   * Clone a host's configured template VM into a fresh emulator named `name`.
   * Used to provision a brand-new bot — no existing Bot row is required.
   */
  async cloneTemplate(
    ip: string,
    options: { name: string; launch?: boolean },
  ): Promise<CloneEmulatorResult> {
    const { name, launch = true } = options;
    this.logger.log(`Cloning template on ${ip} → "${name}"`);

    try {
      const { data } = await axios.post<CloneEmulatorResult>(
        `${this.agentUrl(ip)}/clone`,
        { name, launch },
        {
          headers: { "x-agent-key": this.requireAgentKey() },
          timeout: CLONE_REQUEST_TIMEOUT_MS,
        },
      );

      this.logger.log(
        `Template clone on ${ip} → VM ${data.cloneIndex} (${ip}:${data.adbPort ?? "stopped"})`,
      );
      return data;
    } catch (error) {
      throw describeAgentError(error, "mumu-agent", `template clone on ${ip}`);
    }
  }

  private agentUrl(ip: string): string {
    return `http://${ip}:${this.agentPort}`;
  }

  private requireAgentKey(): string {
    if (!this.agentKey) throw new Error("MUMU_AGENT_KEY is not configured");
    return this.agentKey;
  }
}
