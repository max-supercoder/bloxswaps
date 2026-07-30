import type { Bot } from "@bloxswaps/database";
import type {
  BotCommand,
  BotCommandAck,
  LobbyPlayersAck,
} from "@botops/src/types/bot-command";
import { api, handleError } from "./instance";

// Above the server's slowest command budget — below it the browser aborts a request still running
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
