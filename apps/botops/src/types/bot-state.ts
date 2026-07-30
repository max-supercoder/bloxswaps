import type { BotStateSnapshot } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import type { HostState } from "./host-state";

// Identity from the Postgres `bot` row; runtime from apps/bot's `bot:state:<botId>` hash. `host` is
// the one derived field — there is no host table, so src/server/fleet.ts builds it from the ip.
export interface BotState {
  botId: Bot["id"];
  name: Bot["name"];
  enabled: Bot["enabled"];
  lobbyOwner: Bot["lobbyOwner"];
  host: HostState["label"];
  ip: Bot["ip"];
  adbPort: Bot["adbPort"];
  placeId: Bot["placeId"];
  linkCode: Bot["linkCode"];
  // bot_cookie rows for this bot. A count has no column of its own to derive from.
  cookieCount: number;
  // Null when apps/bot has published nothing — unmeasured, not a bot that reported and is down
  snapshot: BotStateSnapshot | null;
}
