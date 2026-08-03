import type { Bot } from "@bloxswaps/database";

export interface HostRestartQueue {
  running: Bot["id"] | null;
  queued: Bot["id"][];
}

// No host table and no host agent, so every measurement is null — and null must never be defaulted
export interface HostState {
  ip: Bot["ip"];
  label: string;
  cpuPercent: number | null;
  ramPercent: number | null;
  uptimeSeconds: number | null;
  adbOk: boolean | null;
  restartQueue: HostRestartQueue | null;
}
