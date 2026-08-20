import type { BotState } from "./bot-state";
import type { HostState } from "./host-state";

export interface FleetPayload {
  bots: BotState[];
  hosts: HostState[];
}

export interface BotDetailPayload {
  bot: BotState;
}
