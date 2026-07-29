import type { BotCookieState, BotRecoveryState } from "@bloxswaps/common";
import {
  EMULATOR_REBOOT_ON_ATTEMPT,
  LOBBY_COUNT_TTL_SECONDS,
} from "@bloxswaps/common";
import {
  ATTENTION_STATUSES,
  STATUS_TRIAGE_RANK,
} from "@botops/src/constants/status";
import {
  HEARTBEAT_DANGER_SECONDS,
  HEARTBEAT_WARNING_SECONDS,
  TRADE_ELAPSED_DANGER_SECONDS,
  TRADE_ELAPSED_WARNING_SECONDS,
} from "@botops/src/constants/thresholds";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { Severity } from "@botops/src/types/severity";

// Guard order is STATUS_PRECEDENCE: drain > down > auth > captcha > idle > drift > live.
// `unknown` slots in after captcha: those four decide on inputs we either have or can treat as
// absent, whereas idle/drift/live all turn on `session`, which a bot with no snapshot does not
// report. Falling through to "idle" there would label a whole fleet "Not in game" off a measurement
// nobody took.
export function deriveBotStatus(state: BotState): BotStatus {
  if (state.drain) return "drain";
  if (!state.ws.open) return "down";
  if (state.cookie.state === "rejected") return "auth";
  if (state.captcha) return "captcha";
  if (!state.session) return "unknown";
  if (!state.session.inGame) return "idle";
  // `false` is a measured wrong lobby; `null` is nobody measured. Treating null as drift would
  // paint the whole fleet amber off an observation that was never taken.
  if (state.session.inOwnServer === false) return "drift";
  return "live";
}

export function heartbeatSeverity(ageSeconds: number | null): Severity {
  if (ageSeconds === null) return "unknown";
  if (ageSeconds > HEARTBEAT_DANGER_SECONDS) return "danger";
  if (ageSeconds > HEARTBEAT_WARNING_SECONDS) return "warn";
  return "ok";
}

// Past the ttl the count is dead-man expired, not zero — the row appends "·stale"
export function lobbyCountSeverity(ageSeconds: number | null): Severity {
  if (ageSeconds === null) return "unknown";
  return ageSeconds > LOBBY_COUNT_TTL_SECONDS ? "warn" : "ok";
}

export function tradeElapsedSeverity(elapsedSeconds: number | null): Severity {
  if (elapsedSeconds === null) return "unknown";
  if (elapsedSeconds > TRADE_ELAPSED_DANGER_SECONDS) return "danger";
  if (elapsedSeconds > TRADE_ELAPSED_WARNING_SECONDS) return "warn";
  return "ok";
}

export function cookieSeverity(state: BotCookieState["state"]): Severity {
  if (state === null) return "unknown";
  if (state === "rejected") return "danger";
  if (state === "expiring") return "warn";
  return "ok";
}

// At EMULATOR_REBOOT_ON_ATTEMPT the reconnect loop stops relaunching and power-cycles the guest
export function recoverySeverity(
  attempt: BotRecoveryState["attempt"] | null,
): Severity {
  if (attempt === null) return "unknown";
  if (attempt >= EMULATOR_REBOOT_ON_ATTEMPT) return "danger";
  if (attempt > 0) return "warn";
  return "ok";
}

// Everything that needs a human, worst first — the incident inbox, the compare fallback set and the
// staggered-restart target set are all this same list. An `unknown` bot is not in it: ATTENTION_STATUSES
// excludes it, so a partial read model cannot manufacture incidents.
export const botsNeedingAttention = (bots: BotState[]): BotState[] =>
  bots
    .filter((bot) => ATTENTION_STATUSES.has(deriveBotStatus(bot)))
    .sort(
      (a, b) =>
        STATUS_TRIAGE_RANK[deriveBotStatus(a)] -
        STATUS_TRIAGE_RANK[deriveBotStatus(b)],
    );
