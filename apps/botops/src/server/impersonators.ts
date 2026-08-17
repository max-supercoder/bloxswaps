import { checkImpersonationPair } from "@bloxswaps/common";
import { IMPERSONATOR_SCAN_CONCURRENCY } from "@botops/src/constants/impersonators";
import type { LobbyPlayersAck } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  ImpersonatorScan,
  ImpersonatorScanFailure,
  ImpersonatorSighting,
} from "@botops/src/types/impersonator";
import type { LobbyPlayer } from "@botops/src/types/lobby-player";
import { sendCommand } from "./bot-gateway";
import { readBotStates } from "./fleet";

// Reading a lobby is a live round trip into that bot's VIP server, so only bots that could answer one
// are asked: a disabled or disconnected bot has no lobby to read and would only add a timeout.
const canReadLobby = (bot: BotState): boolean =>
  bot.enabled && bot.lobbyOwner && bot.snapshot?.ws.open === true;

// Only the fields this scan reads — a lobby entry missing one of them is what would otherwise throw
// deep inside the sweep
const isLobbyPlayer = (value: unknown): value is LobbyPlayer => {
  const player = value as Partial<LobbyPlayer> | null;
  return (
    typeof player?.username === "string" &&
    typeof player.displayName === "string" &&
    typeof player.isBot === "boolean"
  );
};

// getLobbyPlayerStatuses is the one command whose ack carries a payload, and sendCommand is typed to
// the shared BotCommandAck — so the player list is checked here rather than asserted into existence.
const readLobby = async (bot: BotState): Promise<LobbyPlayer[]> => {
  const ack = await sendCommand({
    name: "getLobbyPlayerStatuses",
    botId: bot.botId,
  });

  const { players } = ack as Partial<LobbyPlayersAck>;
  if (!Array.isArray(players)) {
    throw new Error(
      `${bot.name} answered the lobby read without a player list`,
    );
  }
  // Every entry is read below, so a malformed one is rejected here where the caller still treats it
  // as one unreadable lobby rather than mid-loop, where it would abort the whole scan
  if (!players.every(isLobbyPlayer)) {
    throw new Error(`${bot.name} answered with a malformed player entry`);
  }
  return players;
};

/**
 * Check every readable lobby for players whose name trips the impersonation check.
 *
 * The same `checkImpersonationPair` the bot service runs on friend requests and joins, so this tab
 * agrees with the automatic path by construction rather than by a second, drifting copy of the rules.
 * Failures are reported rather than swallowed: a lobby that could not be read has not been cleared,
 * and an empty result would otherwise read as "no impersonators anywhere".
 */
export const scanForImpersonators = async (): Promise<ImpersonatorScan> => {
  const bots = (await readBotStates()).filter(canReadLobby);

  const sightings: ImpersonatorSighting[] = [];
  const failures: ImpersonatorScanFailure[] = [];
  let lobbiesRead = 0;
  let playersChecked = 0;

  // Each read is a round trip through the bot service to one emulator, so they are paced rather than
  // fired at the whole fleet at once. One lobby refusing to answer is recorded and the sweep carries
  // on: the point of the tab is what the other lobbies hold.
  for (let i = 0; i < bots.length; i += IMPERSONATOR_SCAN_CONCURRENCY) {
    const batch = bots.slice(i, i + IMPERSONATOR_SCAN_CONCURRENCY);

    await Promise.all(
      batch.map(async (bot) => {
        let players: LobbyPlayer[];
        try {
          players = await readLobby(bot);
        } catch (error) {
          failures.push({
            botId: bot.botId,
            botName: bot.name,
            reason:
              error instanceof Error ? error.message : "lobby read failed",
          });
          return;
        }

        lobbiesRead += 1;
        for (const player of players) {
          // Our own bots share the naming the check looks for, so they always match it
          if (player.isBot) continue;
          playersChecked += 1;

          const verdict = checkImpersonationPair(
            player.username,
            player.displayName,
          );
          if (!verdict.isImpersonator) continue;

          sightings.push({
            botId: bot.botId,
            botName: bot.name,
            host: bot.host,
            userId: player.userId,
            username: player.username,
            displayName: player.displayName,
            isCloseToBotName: verdict.isCloseToBotName,
            method: verdict.method,
            isBlocked: player.isBlocked,
            hasTrade: player.hasTrade,
          });
        }
      }),
    );
  }

  // The tight tier first: those are the ones the bot service would have banned outright
  sightings.sort(
    (left, right) =>
      Number(right.isCloseToBotName) - Number(left.isCloseToBotName),
  );

  return {
    scannedAt: new Date().toISOString(),
    lobbiesRead,
    playersChecked,
    sightings,
    failures,
  };
};
