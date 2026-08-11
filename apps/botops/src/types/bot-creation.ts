import type { Bot } from "@bloxswaps/database";
import type { EmulatorAdbProbe } from "./emulator";

/**
 * The operator pastes a cookie and picks a host; everything else about the bot's identity (Bot.id,
 * Bot.name) is Roblox's own word about that cookie. A bot cannot be created without one — its id IS
 * the account's numeric Roblox user id, and there is nowhere else it can be typed from.
 */
export interface CreateBotRequest {
  cookie: string;
  ip: Bot["ip"];
  adbPort: NonNullable<Bot["adbPort"]>;
  placeId?: string | null;
  linkCode?: string | null;
}

export interface CreateBotResult {
  bot: {
    id: Bot["id"];
    name: Bot["name"];
    ip: Bot["ip"];
    adbPort: NonNullable<Bot["adbPort"]>;
  };
  // The row is written first and the probe follows — the same contract as wiring
  probe: EmulatorAdbProbe;
}
