import type { BotRecoveryState } from "@bloxswaps/common";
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

// `unknown` twice: idle/drift/live all read `session`, so an unmeasured one must not fall to idle
export function deriveBotStatus({ snapshot }: BotState): BotStatus {
  if (!snapshot) return "unknown";
  if (snapshot.drain) return "drain";
  if (!snapshot.ws.open) return "down";
  if (snapshot.captcha) return "captcha";
  if (!snapshot.session) return "unknown";
  if (!snapshot.session.inGame) return "idle";
  // `false` is a measured wrong lobby; `null` is nobody measured, which is not drift
  if (snapshot.session.inOwnServer === false) return "drift";
  return "live";
}

// The producer is silent, not the fleet — every socket closed is a different emergency
export const isFleetDegraded = (bots: BotState[]) =>
  bots.length > 0 && bots.every((bot) => bot.snapshot === null);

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

// At EMULATOR_REBOOT_ON_ATTEMPT the reconnect loop stops relaunching and power-cycles the guest
export function recoverySeverity(
  attempt: BotRecoveryState["attempt"] | null,
): Severity {
  if (attempt === null) return "unknown";
  if (attempt >= EMULATOR_REBOOT_ON_ATTEMPT) return "danger";
  if (attempt > 0) return "warn";
  return "ok";
}

// ATTENTION_STATUSES excludes `unknown`, so a partial read model cannot manufacture incidents
export const botsNeedingAttention = (bots: BotState[]): BotState[] =>
  bots
    .filter((bot) => ATTENTION_STATUSES.has(deriveBotStatus(bot)))
    .sort(
      (a, b) =>
        STATUS_TRIAGE_RANK[deriveBotStatus(a)] -
        STATUS_TRIAGE_RANK[deriveBotStatus(b)],
    );
