import { MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST } from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { pluralize, secondsSince } from "./format";

export interface Impact {
  text: string;
  severity: Severity;
}

// An unmeasured input reads as `unknown`, never 0 — "0 players will be dropped" is the dangerous lie
export function describeImpact(
  state: BotState,
  host: HostState,
  now: number,
): Impact[] {
  const { snapshot } = state;
  if (snapshot === null) {
    return [
      {
        text: `${state.name} has published no state, so we cannot say whether anyone is in its lobby or whether it is holding a trade`,
        severity: "unknown",
      },
    ];
  }

  const impacts: Impact[] = [
    snapshot.lobby === null
      ? {
          text: "Anyone in the lobby will be dropped, and we cannot say how many — nothing reports this bot's lobby count",
          severity: "unknown",
        }
      : {
          text: `${pluralize(snapshot.lobby.count, "player")} in the lobby will be dropped`,
          severity: "ok",
        },
  ];

  const trade = snapshot.trade;
  if (trade) {
    impacts.push({
      text:
        trade.startedAt === null
          ? `Mid-trade with ${trade.robloxUsername}, elapsed time unknown — the leg cancels as PLAYER_LEFT`
          : `Mid-trade with ${trade.robloxUsername} at ${secondsSince(trade.startedAt, now)}s — the leg cancels as PLAYER_LEFT`,
      severity: "warn",
    });
  } else {
    impacts.push({
      text: "No trade in progress on this bot",
      severity: "ok",
    });
  }

  // The design read a `busy` flag off the bot; the real slot is held by the host's restart queue
  if (host.restartQueue === null) {
    impacts.push({
      text: `${host.label} restart slots are unknown — nothing publishes what is already power-cycling there`,
      severity: "unknown",
    });
    return impacts;
  }

  const slots =
    host.restartQueue.running === null
      ? "free"
      : `busy (cap is ${MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST} per host)`;
  impacts.push({
    text: `${host.label} restart slots: ${slots}`,
    severity: "ok",
  });

  return impacts;
}

export function describeHostImpact(
  host: HostState,
  bots: BotState[],
): Impact[] {
  const midTrade = bots.filter((bot) => bot.snapshot?.trade).length;
  // The total is a floor — bots with no lobby on record are counted separately, never as 0
  const counts = bots.flatMap((bot) =>
    bot.snapshot?.lobby ? [bot.snapshot.lobby.count] : [],
  );
  const players = counts.reduce((total, count) => total + count, 0);
  const unreported = bots.length - counts.length;

  const impacts: Impact[] = [
    {
      text: `${pluralize(bots.length, "bot")} on ${host.label} will power-cycle, ${MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST} at a time`,
      severity: "ok",
    },
    midTrade > 0
      ? {
          text: `${pluralize(midTrade, "trade")} in progress — those legs cancel as PLAYER_LEFT`,
          severity: "warn",
        }
      : { text: "No trades are in progress on this host", severity: "ok" },
  ];

  if (unreported > 0) {
    impacts.push({
      text:
        counts.length === 0
          ? `Anyone across its lobbies will be dropped, and we cannot say how many — none of the ${pluralize(bots.length, "bot")} is reporting a lobby count`
          : `At least ${pluralize(players, "player")} across its lobbies will be dropped, and more we cannot count — ${unreported} of ${bots.length} report no lobby count`,
      severity: "unknown",
    });
    return impacts;
  }

  impacts.push({
    text: `${pluralize(players, "player")} across its lobbies will be dropped`,
    severity: "ok",
  });

  return impacts;
}
