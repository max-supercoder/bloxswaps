/**
 * Bot Management Constants
 */

import { MAX_TRADE_TIMEOUT, MIN_MS } from "@bloxswaps/common";

// How long a relaunched bot has to load Roblox, join its server and open its websocket - 3 minutes.
// A minute is under a cold load on a contended host, so the bot connects just after the timeout and
// the loop scores a failure against a bot that did come back, climbing it toward a needless reboot.
export const BOT_CONNECTION_TIMEOUT_DURATION = 3 * 60 * 1000;

// Bound the settlement-journal read so a wedged emulator can not hold the device lock - 10 seconds.
// Deliberately NOT applied to the bot lifecycle ops (connect/push/launch/cookie): those cross the
// internet to the emulator hosts and a tight cap there would fail bot startup fleet-wide.
export const ADB_COMMAND_TIMEOUT_MS = 10 * 1000;

// Max time an event handler may run before the per-bot queue abandons it and moves on - 15 seconds.
// A handler still running past this is wedged on an unresponsive bot; bailing fast frees the bot's serial queue.
export const HANDLER_TIMEOUT_MS = 15 * 1000;

// Trade-path bot round-trips (inventory checks, user messages, trade actions) fail fast so one
// unresponsive bot can't stack 30s waits and trip HANDLER_TIMEOUT_MS - 5 seconds
export const TRADE_ACTION_TIMEOUT_MS = 5 * 1000;

// Reads are idempotent, so a single slow emulator round-trip must not fail one outright. This is the
// difference between a stalled bot and a lost trade: completion settlement can't be verified without
// get_inventory_quantities, and throwing there aborts before completeBotTrade, stranding a leg whose
// items have already physically moved in-game - which PLAYER_LEFT then cancels.
export const BOT_READ_MAX_ATTEMPTS = 3;
export const BOT_READ_RETRY_DELAY_MS = 500;

// The bot's stock at trade_started, which completion diffs against to prove the trade actually
// moved anything. It lives in the per-bot in-memory trade state, which a bot-service restart or a
// re-bound leg loses - and completion then has no way to tell a settled trade from one the partner
// declined at ARE YOU SURE. Mirrored here so recovery can still verify instead of refusing a leg
// whose items have already physically moved. Minutes are enough; hours cost nothing.
export const STOCK_BASELINE_TTL_SECONDS = 2 * 60 * 60;
export const stockBaselineKey = (botTradeId: number) =>
  `bot_trade:${botTradeId}:stock_baseline`;

// A screen-reading bot has no executor, so its stock is read by its lobby owner instead. That read
// sits INSIDE a trade_completed handler, which HANDLER_TIMEOUT_MS abandons at 15s - and the ordinary
// get_user_inventory budget is 45s, sized for a player still loading. A bot mid-trade is already
// in-server, so it does not need that: bounded here to leave the handler room to finish settling.
export const SETTLEMENT_READ_TIMEOUT_MS = 8 * 1000;

// Cap inbound bot WS frames so a runaway message can't exhaust the bot service's memory - 16 MB (well above any inventory payload)
export const MAX_WS_PAYLOAD_BYTES = 16 * 1024 * 1024;

// A backed-up outbound socket means the bot isn't draining frames (unresponsive) - fail the send fast above this - 1 MB
export const MAX_WS_BACKPRESSURE_BYTES = 1024 * 1024;

// Maximum retries for bot inventory sync
export const BOT_INVENTORY_SYNC_MAX_RETRIES = 3;

/**
 * When to read a user's inventory again after a trade they were paid in.
 *
 * MM2 does not put received items into a player's inventory when a trade
 * settles: it shows one Claim modal per item and the payout sits there until
 * each is tapped. The bot claims its own; a person taps theirs whenever they
 * notice. So the read fired at completion is taken in the window where the
 * items they GAVE are already gone and the items they RECEIVED have not
 * arrived, and that snapshot replaces their whole inventory.
 *
 * Nothing can observe the tap, so the answer is to look again rather than to
 * invent the quantities: each read is the live truth at that moment, and one of
 * these lands after a person has got round to it.
 */
export const USER_CLAIM_REFRESH_MS = [45 * 1000, 3 * 60 * 1000];

// A reconnect only clears the attempt counter once its socket has held this long - one that registers then drops sooner (a crash-looping app) stays a failed attempt, so the loop climbs to EMULATOR_REBOOT_ON_ATTEMPT and power-cycles instead of resetting on every flap - 20 seconds.
export const RECONNECT_STABLE_WINDOW_MS = 20 * 1000;

// A reconnect holding the reconnecting lock past this is hung (a launch slot that never freed, a timeout-less call) - the periodic check force-clears the lock so the bot retries instead of being skipped forever. Well above the worst-case attempt (emulator power-cycle + boot + WS wait) - 10 minutes.
export const RECONNECT_STUCK_TIMEOUT_MS = 10 * 60 * 1000;

// Budget for the SSH call that triggers the host-side restart wrapper (checks MuMu adb-remote, shuts the guest down, relaunches) - separate from the adb boot-wait above.
export const EMULATOR_SSH_TIMEOUT_MS = 120 * 1000;

// Host-side restart wrapper - setup-host.ps1 installs it at this exact path on every host, so it's fixed, not configurable.
export const EMULATOR_RESTART_WRAPPER_PATH =
  "C:\\bloxswaps\\restart-emulator.ps1";

// Restarts ONE bot's screen-trading agent, by ending and re-running that bot's own scheduled task.
// Same fixed-path reasoning as the emulator wrapper above.
export const AGENT_RESTART_WRAPPER_PATH = "C:\\bloxswaps\\restart-agent.ps1";

// Where a host keeps the list of agent bots it runs, and the script that turns it into one
// scheduled task per bot. Fixed paths for the same reason as the wrappers above.
export const AGENT_ROSTER_REMOTE_PATH = "C:\bloxswapsagent\roster.json";
export const AGENT_REGISTER_SCRIPT_PATH = "C:\bloxswaps\register-agents.ps1";

// Which reconnect attempt starts restarting a CRASHED agent (one on the right build that simply
// went away). Not the first: the host task retries on its own, and the agent needs up to three
// minutes to reach the lobby before it opens a socket, so an immediate restart kills a bot that
// was already coming back. A version-stale agent does not wait - that is a deploy, not a crash.
export const AGENT_RESTART_ON_ATTEMPT = 2;

// The build every agent bot should be running. Unset means the whole agent-restart path is off: a
// bot is only ever restarted for being on a DIFFERENT version, never for an unknown one.
export const AGENT_TARGET_VERSION_ENV = "AGENT_TARGET_VERSION";

// The other two host-side scripts setup-host.ps1 installs, at the same fixed location.
export const EMULATOR_INVENTORY_SCRIPT_PATH =
  "C:\\bloxswaps\\emulator-inventory.ps1";
export const EMULATOR_PROVISION_SCRIPT_PATH =
  "C:\\bloxswaps\\provision-emulator.ps1";
export const HOST_METRICS_SCRIPT_PATH = "C:\\bloxswaps\\host-metrics.ps1";

// Per-adb-call budget when an operator probes a rewired bot - the rewire has already been written and
// the operator is waiting on the verdict, so an unreachable host has to answer "no" rather than hang.
export const EMULATOR_ADB_PROBE_TIMEOUT_MS = 4 * 1000;

// Base trade timeout is randomized per trade in this range so the cutoff isn't a fixed, fingerprintable value
// Covers a person adding items and confirming twice while the bot waits for
// their accept. Not a licence for a slow bot: measured end to end, the bot goes
// from seeing the accept to done in 5 seconds, so anything longer than that is
// the agent's own latency and belongs in the agent, not here.
const BASE_TRADE_TIMEOUT_MIN = 75;
const BASE_TRADE_TIMEOUT_MAX = 90;
const SECONDS_PER_USER_ITEM = 8;
const SECONDS_PER_50_INVENTORY_ITEMS = 5;

export function calculateTradeTimeout(
  userItemCount: number,
  inventorySize: number,
): number {
  const baseTimeout =
    BASE_TRADE_TIMEOUT_MIN +
    Math.floor(
      Math.random() * (BASE_TRADE_TIMEOUT_MAX - BASE_TRADE_TIMEOUT_MIN + 1),
    );
  const itemTime = userItemCount * SECONDS_PER_USER_ITEM;
  const inventoryTime =
    Math.floor(inventorySize / 50) * SECONDS_PER_50_INVENTORY_ITEMS;
  return Math.min(baseTimeout + itemTime + inventoryTime, MAX_TRADE_TIMEOUT);
}

export const ROBLOX_BLOCK_DURATION = 0.5 * 60 * 1000; // 0.5 minutes in milliseconds
export const UNBLOCK_SCHEDULER_INTERVAL = 15000; // 15 seconds
export const BLOCK_QUEUE_PROCESS_INTERVAL = 500;

export const SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED = 15;

export const LOBBY_CLEANING_INTERVAL = 10000;

// A resident impersonator is re-detected by every lobby sweep, so one squatter alerts 6x a minute
// per bot until they leave - one alert per impersonator per bot per 30 minutes instead, so a block
// that failed stays readable in the channel rather than buried under repeats of the same sighting.
export const IMPERSONATION_ALERT_WINDOW_MS = 30 * MIN_MS;
