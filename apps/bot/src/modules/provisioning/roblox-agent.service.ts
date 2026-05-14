import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";
import { describeAgentError } from "../../common/utils/agent-error";

// Every VPS runs a @bloxswaps/roblox-agent on the same port — the agent URL
// for any host is derived from its IP.
const DEFAULT_AGENT_PORT = 7799;

// A browser login can run up to ~5 min (captcha solve + post-login settle).
const LOGIN_REQUEST_TIMEOUT_MS = 6 * 60_000;

export interface RobloxLoginResult {
  cookie: string;
  userId: number | null;
}

/**
 * Talks to the per-VPS @bloxswaps/roblox-agent over HTTP to log into Roblox
 * via its headed-Chrome browser flow. Credentials are passed through for the
 * single login request and never persisted.
 */
@Injectable()
export class RobloxAgentService {
  private readonly logger = new Logger(RobloxAgentService.name);
  private readonly agentPort: number;
  private readonly agentKey: string;

  constructor(private readonly configService: ConfigService) {
    const portRaw = this.configService.get<string>("ROBLOX_AGENT_PORT");
    this.agentPort = portRaw ? Number(portRaw) : DEFAULT_AGENT_PORT;
    this.agentKey = this.configService.get<string>("ROBLOX_AGENT_KEY", "");
  }

  async login(
    ip: string,
    username: string,
    password: string,
  ): Promise<RobloxLoginResult> {
    if (!this.agentKey) throw new Error("ROBLOX_AGENT_KEY is not configured");

    this.logger.log(`Logging in "${username}" via roblox-agent at ${ip}`);

    try {
      const { data } = await axios.post<RobloxLoginResult>(
        `http://${ip}:${this.agentPort}/login`,
        { username, password },
        {
          headers: { "x-agent-key": this.agentKey },
          timeout: LOGIN_REQUEST_TIMEOUT_MS,
        },
      );
      return data;
    } catch (error) {
      throw describeAgentError(error, "roblox-agent", `login for ${username}`);
    }
  }
}
