import type { BotCommandName } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";

// Everything a moderator may run: the reads, plus clearing a lobby, blocking a player, sending
// messages and syncing an inventory. Restart, reset VIP, power-cycle, drain and staggered restart
// are admin-only. So is the RDP launcher, which has no command name and checks isAdmin directly.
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

// A denied control renders disabled with this tooltip, never hidden — a moderator looking at a fleet
// on fire has to know instantly whether they can fix it or must page someone.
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

// An action that runs on a host also has to say what it would touch, and the host hash expires at
// 60s while the bot's runs to 90s — so a reporting bot can outlive its host's record.
export const commandGate = (
  allowed: boolean,
  action: string,
  bot: BotState,
  host: HostState | undefined,
): AccessGate | null => {
  const denied = adminGate(allowed, action);
  if (denied) return denied;
  if (host) return null;
  return {
    title: "No host snapshot",
    body: `${bot.host} has not reported in the last 60 seconds, so we cannot say what ${action.toLowerCase()} would touch.`,
  };
};
