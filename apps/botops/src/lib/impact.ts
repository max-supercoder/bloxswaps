import { MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST } from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { pluralize, secondsSince } from "./format";

export interface Impact {
  text: string;
  severity: Severity;
}

// The confirm dialog's "What this touches" list. Never ship a bare "Are you sure?".
//
// An unmeasured input says so and carries `unknown`; it never collapses to a zero. "0 players in
// the lobby will be dropped" is the one line here that would walk an operator through a destructive
// action they would otherwise have stopped at, and it reads identically whether the lobby is empty
// or whether nothing is reporting it.
export function describeImpact(
  state: BotState,
  host: HostState,
  now: number,
): Impact[] {
  const impacts: Impact[] = [
    state.lobby === null
      ? {
          text: "Anyone in the lobby will be dropped, and we cannot say how many — nothing reports this bot's lobby count",
          severity: "unknown",
        }
      : {
          text: `${pluralize(state.lobby.count, "player")} in the lobby will be dropped`,
          severity: "ok",
        },
  ];

  // A null `trade` is the one absence we can trust: it means no leg is IN_PROGRESS on bot_trade
  const trade = state.trade;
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

// The host-wide sibling of describeImpact. "Restart its bots" has no single BotState to describe, so
// the confirm names the whole set it power-cycles instead.
export function describeHostImpact(
  host: HostState,
  bots: BotState[],
): Impact[] {
  const midTrade = bots.filter((bot) => bot.trade !== null).length;
  // Sum only the lobbies that reported, and count the rest — a bot with no lobby key is missing
  // from the total, so the total is a floor rather than the answer
  const counts = bots.flatMap((bot) =>
    bot.lobby === null ? [] : [bot.lobby.count],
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
