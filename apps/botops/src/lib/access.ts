import type { BotCommandName } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";

// Everything else is admin-only, including the RDP launcher (no command name, checks isAdmin)
const MODERATOR_COMMANDS = new Set<BotCommandName>([
  "getLobbyPlayerStatuses",
  "getBotInventory",
  "getUserInventory",
  "clearLobby",
  "blockUserImmediately",
  "clearDelayedBlock",
  "sendUserMessage",
  "sendTradeRequest",
  "declineTrade",
  "syncBotInventory",
]);

export const isAdmin = (role: OperatorRole) => role === "admin";

export const canRun = (role: OperatorRole, command: BotCommandName) =>
  isAdmin(role) || (role === "moderator" && MODERATOR_COMMANDS.has(command));

// A denied control renders disabled with this tooltip, never hidden
export const ADMIN_ONLY_TOOLTIP = "Admins only";

// `action` is the blocked control's own label, e.g. "Restart bot" or "Opening a host session"
export const adminOnlyToastBody = (action: string) =>
  `${action} needs the admin role. Ask an admin, or page whoever is on call.`;

// Why a control cannot run — the tooltip text, and what clicking it explains. Null means it can.
export interface AccessGate {
  title: string;
  body: string;
}

export const adminGate = (
  allowed: boolean,
  action: string,
): AccessGate | null =>
  allowed
    ? null
    : { title: ADMIN_ONLY_TOOLTIP, body: adminOnlyToastBody(action) };

// A command must be describable before it is offered — this is what makes a degraded console inert
export const commandGate = (
  allowed: boolean,
  action: string,
  bot: BotState,
  host: HostState | undefined,
): AccessGate | null => {
  const denied = adminGate(allowed, action);
  if (denied) return denied;
  if (bot.snapshot === null) {
    return {
      title: "Not reporting",
      body: `${bot.name} has published no state, so we cannot say what ${action.toLowerCase()} would touch — and the console does not send a command it cannot describe.`,
    };
  }
  if (host) return null;
  // Roster and hosts are two queries, so a bot added between them arrives without its host
  return {
    title: "No host record",
    body: `${bot.host} is not in this read of the roster, so we cannot say what ${action.toLowerCase()} would touch.`,
  };
};
