import type { Bot, User } from "@bloxswaps/database";
import type { HostState } from "./host-state";

/**
 * A player sitting in a live lobby whose name trips the same impersonation check the bot service runs
 * on friend requests and joins. Reported, never acted on: this tab is a human's second look at what
 * the automatic path already decided, so nothing here blocks or bans on its own.
 */
export interface ImpersonatorSighting {
  botId: Bot["id"];
  botName: Bot["name"];
  host: HostState["label"];
  // Roblox answers with a number, while User.robloxUserId is a String column
  userId: number;
  username: User["robloxUsername"];
  displayName: User["robloxDisplayName"];
  // The tight tier — the only signal the bot service auto-bans on
  isCloseToBotName: boolean;
  // Which signal matched: "pattern", "editdist", "fuzzy", or a "+"-joined combination
  method: string;
  // What the lobby read already knew about them, so an operator can see it was handled
  isBlocked: boolean;
  hasTrade: boolean;
}

/** A lobby that could not be read, so its players were never checked — absence of a sighting is not proof */
export interface ImpersonatorScanFailure {
  botId: Bot["id"];
  botName: Bot["name"];
  reason: string;
}

export interface ImpersonatorScan {
  scannedAt: string;
  // Lobbies actually read, and the players seen across them
  lobbiesRead: number;
  playersChecked: number;
  sightings: ImpersonatorSighting[];
  failures: ImpersonatorScanFailure[];
}
