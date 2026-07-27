import type { AuditEntry } from "./audit-entry";
import type { BotState } from "./bot-state";
import type { FleetEvent } from "./fleet-event";
import type { HostState } from "./host-state";

export interface FleetPayload {
  bots: BotState[];
  hosts: HostState[];
}

export interface BotDetailPayload {
  bot: BotState;
  // Epoch ms the captcha gate was first seen — bot:captcha:<botId>, deleted on resume
  captchaSince: number | null;
  timeline: FleetEvent[];
}

// Newest first, so events[0] is the most recent and its id is the cursor to poll ?after= with
export interface EventsPayload {
  events: FleetEvent[];
  cursor: FleetEvent["id"] | null;
}

export interface AuditPayload {
  entries: AuditEntry[];
  cursor: AuditEntry["when"] | null;
}
