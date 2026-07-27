import type { BotStatus } from "../types/bot-status";
import type { ConnectionState, OperatorRole } from "../types/connection";

// The chip and footer glyphs reuse the seven status marker shapes, so a frozen feed reads with the
// same vocabulary as a broken bot: paused is the drain bar, a dropped socket the captcha triangle,
// an expired session the offline square.
export const CONNECTION_MARKER: Record<ConnectionState, BotStatus> = {
  live: "live",
  paused: "drain",
  reconnecting: "captcha",
  expired: "down",
};

export const CONNECTION_LABELS: Record<ConnectionState, string> = {
  live: "Live",
  paused: "Paused",
  reconnecting: "Reconnecting",
  expired: "Session expired",
};

// Sidebar footer line — names which side stopped, not just that something did
export const CONNECTION_FOOTER: Record<ConnectionState, string> = {
  live: "Socket.IO connected",
  paused: "Feed paused by you",
  reconnecting: "Socket.IO reconnecting",
  expired: "Access session expired",
};

export const ROLE_LABELS: Record<OperatorRole, string> = {
  admin: "Admin",
  moderator: "Moderator",
  none: "No role",
};
