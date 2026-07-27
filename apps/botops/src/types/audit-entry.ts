import type { BotCommandName } from "./bot-command";

export interface AuditEntry {
  // Epoch milliseconds
  when: number;
  // Cf-Access-Authenticated-User-Email — an operator may have no User record, so this is not a column
  actorEmail: string;
  action: BotCommandName;
  // Bot name, "HOST-D:7401" or "platform", depending on what the command addressed
  target: string;
  result: "ok" | "failed";
  detail: string;
}
