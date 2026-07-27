import type { Bot } from "@bloxswaps/database";
import type {
  BotCommand,
  BotCommandAck,
  LobbyPlayersAck,
} from "@botops/src/types/bot-command";
import { api, handleError } from "./instance";

// The server's own budget for the slowest command (a restart that power-cycles the emulator), plus
// room for the round trip. Below this the browser would abort a request the server is still
// serving, and the operator would read a failure while the restart runs on — the exact mistake the
// gateway's own timeout handling exists to prevent.
const COMMAND_REQUEST_TIMEOUT_MS = 250_000;

// The route handler throws on a `success: false` ack, so anything that returns here succeeded.
const run = async (command: BotCommand) => {
  try {
    const { data } = await api.post<ApiResponse<BotCommandAck>>(
      "/commands",
      command,
      { timeout: COMMAND_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, `Failed to run ${command.name}`);
  }
};

// getLobbyPlayerStatuses is the one command whose ack is a read — it carries the player list.
const lobbyPlayers = async (botId: Bot["id"]) => {
  try {
    const { data } = await api.post<ApiResponse<LobbyPlayersAck>>("/commands", {
      name: "getLobbyPlayerStatuses",
      botId,
    });
    return data.data;
  } catch (error) {
    throw handleError(error, `Failed to read the lobby on bot ${botId}`);
  }
};

export const commands = { run, lobbyPlayers };
