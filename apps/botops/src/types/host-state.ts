import type { Bot } from "@bloxswaps/database";

export interface HostRestartQueue {
  // MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST is 1, so at most one bot is power-cycling per host
  running: Bot["id"] | null;
  queued: Bot["id"][];
}

// A host is a distinct `ip` on the bot roster — there is no host table and no host agent, so every
// measurement below is null. Same rule as bot-state.ts: `| null` means NOTHING WRITES IT, and it
// must never be defaulted. A host card showing "cpu 0%" or "adb reachable" off no measurement is a
// claim an operator would act on.
export interface HostState {
  ip: Bot["ip"];
  // "HOST-135" — derived from the ip, since there is no host table to name it
  label: string;
  cpuPercent: number | null;
  ramPercent: number | null;
  // Host uptime, not emulator uptime — the cards render it as "12d 4h"
  uptimeSeconds: number | null;
  adbOk: boolean | null;
  // BotService's hostRestartActive map is process-local, so who is power-cycling is unknowable here
  restartQueue: HostRestartQueue | null;
}
