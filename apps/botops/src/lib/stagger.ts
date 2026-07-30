import {
  EMULATOR_RESTART_TIMEOUT_MS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  MIN_MS,
} from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { pluralize } from "./format";

// Each wave gets a full emulator boot budget, so no wave starts before the previous one has adb back
const WAVE_MINUTES = EMULATOR_RESTART_TIMEOUT_MS / MIN_MS;

export interface RestartWave {
  // 1-based — it is the number rendered in the wave's chip
  index: number;
  title: string;
  eta: string;
  bots: BotState[];
}

const groupByHost = (bots: BotState[]) => {
  const byHost = new Map<HostState["label"], BotState[]>();
  for (const bot of bots) {
    const bucket = byHost.get(bot.host);
    if (bucket) bucket.push(bot);
    else byHost.set(bot.host, [bot]);
  }
  return [...byHost.values()];
};

const sliceIntoWaves = (bots: BotState[]) => {
  const buckets = groupByHost(bots);
  const deepest = Math.max(0, ...buckets.map((bucket) => bucket.length));
  const waves = Math.ceil(deepest / MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST);
  return Array.from({ length: waves }, (_, wave) =>
    buckets.flatMap((bucket) =>
      bucket.slice(
        wave * MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
        (wave + 1) * MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
      ),
    ),
  );
};

// Bots holding a trade go last so no leg is cancelled mid-flight
export function planStaggeredRestart(targets: BotState[]): RestartWave[] {
  const free = sliceIntoWaves(targets.filter((bot) => !bot.snapshot?.trade));
  const trading = sliceIntoWaves(targets.filter((bot) => bot.snapshot?.trade));

  return [...free, ...trading].map((bots, index) => ({
    index: index + 1,
    title: `${pluralize(bots.length, "bot")} — one per host`,
    eta: `T+${index * WAVE_MINUTES}m to T+${(index + 1) * WAVE_MINUTES}m`,
    bots,
  }));
}
