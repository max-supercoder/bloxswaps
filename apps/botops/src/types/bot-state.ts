import type { BotStateSnapshot } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import type { HostState } from "./host-state";

// The console's central read model: identity from the Postgres `bot` row, runtime from the
// `bot:state:<botId>` hash apps/bot publishes. The runtime half is @bloxswaps/common's
// BotStateSnapshot verbatim rather than a second declaration of the same fields — one shape, owned
// by the producer, so a field cannot come to mean one thing on each side of Redis. Read that file
// for what every `| null` means: NOT MEASURED — never zero, never false.
//
// Redis has no Date type, so every timestamp in the runtime half is epoch milliseconds.
//
// Identity is deliberately not in the snapshot: name, enabled, lobbyOwner, ip, adbPort, placeId and
// linkCode live on the `bot` row this app already reads, and two sources that can disagree are worse
// than one round trip. `host` is the only derived one — there is no host table, so src/server/fleet.ts
// builds the label from the ip.
//
// Until a producer reaches a given bot its snapshot is simply absent, and fleet.ts fills the same
// shape from Postgres plus the two older keys (bots:live, bot:<id>:lobby) — see the precedence
// comment there for which source wins each field.
export interface BotState extends BotStateSnapshot {
  botId: Bot["id"];
  name: Bot["name"];
  enabled: Bot["enabled"];
  lobbyOwner: Bot["lobbyOwner"];
  host: HostState["label"];
  ip: Bot["ip"];
  adbPort: Bot["adbPort"];
  placeId: Bot["placeId"];
  linkCode: Bot["linkCode"];
}
