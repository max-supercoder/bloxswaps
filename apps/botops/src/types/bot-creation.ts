import type { Bot, BotCookie } from "@bloxswaps/database";
import type { DisplacedBot, EmulatorAdbProbe } from "./emulator";

/**
 * The operator pastes a cookie and picks a host; everything else about the bot's identity (Bot.id,
 * Bot.name) is Roblox's own word about that cookie. A bot cannot be created without one — its id IS
 * the account's numeric Roblox user id, and there is nowhere else it can be typed from.
 *
 * The link code is not here on purpose: it is read off the account's own VIP server at create time,
 * so a bot cannot be registered against a code that was mistyped or belongs to a different server.
 */
export interface CreateBotRequest {
  cookie: BotCookie["cookie"];
  ip: Bot["ip"];
  // Optional: a bot can be registered before its emulator exists, and the column is nullable
  adbPort?: Bot["adbPort"];
  // Optional: defaults to MM2, the place the whole fleet runs
  placeId?: Bot["placeId"];
  // A lobby owner hosts the lobby traders are sent to, so only it takes their friend requests
  lobbyOwner: Bot["lobbyOwner"];
}

export interface CreateBotResult {
  bot: {
    id: Bot["id"];
    name: Bot["name"];
    ip: Bot["ip"];
    // Null when the operator left the port blank — the bot lands unwired
    adbPort: Bot["adbPort"];
    placeId: NonNullable<Bot["placeId"]>;
    // Read off the account's VIP server, which was proven joinable before the bot was written
    linkCode: NonNullable<Bot["linkCode"]>;
  };
  // Empty unless this create took the port off someone — the console warns on what is in here
  displaced: DisplacedBot[];
  // The row is written first and the probe follows — the same contract as wiring. Null when no port
  // was given: there is no device to probe.
  probe: EmulatorAdbProbe | null;
}
