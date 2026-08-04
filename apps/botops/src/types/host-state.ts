import type { Bot } from "@bloxswaps/database";

// A host is a distinct `ip` on the bot roster — there is no host table and nothing measures a host
export interface HostState {
  ip: Bot["ip"];
  label: string;
}
