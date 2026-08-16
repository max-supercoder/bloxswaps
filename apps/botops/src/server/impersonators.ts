import { checkImpersonationPair } from "@bloxswaps/common";
import { IMPERSONATOR_SCAN_CONCURRENCY } from "@botops/src/constants/impersonators";
import type { LobbyPlayersAck } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  ImpersonatorScan,
  ImpersonatorScanFailure,
  ImpersonatorSighting,
} from "@botops/src/types/impersonator";
import { sendCommand } from "./bot-gateway";
import { readBotStates } from "./fleet";

// Reading a lobby is a live round trip into that bot's VIP server, so only bots that could answer one
// are asked: a disabled or disconnected bot has no lobby to read and would only add a timeout.
const canReadLobby = (bot: BotState): boolean =>
  bot.enabled && bot.lobbyOwner && bot.snapshot?.ws.open === true;

const readLobby = async (
  bot: BotState,
): Promise<
  | { bot: BotState; ack: LobbyPlayersAck }
  | { bot: BotState; failure: ImpersonatorScanFailure }
> => {
  try {
    const ack = (await sendCommand({
      name: "getLobbyPlayerStatuses",
      botId: bot.botId,
    })) as LobbyPlayersAck;
    return { bot, ack };
  } catch (error) {
    return {
      bot,
      failure: {
        botId: bot.botId,
        botName: bot.name,
        reason: error instanceof Error ? error.message : "lobby read failed",
      },
    };
  }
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
  // fired at the whole fleet at once
  for (let i = 0; i < bots.length; i += IMPERSONATOR_SCAN_CONCURRENCY) {
    const batch = bots.slice(i, i + IMPERSONATOR_SCAN_CONCURRENCY);
    const results = await Promise.all(batch.map(readLobby));

    for (const result of results) {
      if ("failure" in result) {
        failures.push(result.failure);
        continue;
      }

      lobbiesRead += 1;
      for (const player of result.ack.players) {
        // Our own bots share the naming the check looks for, so they always match it
        if (player.isBot) continue;
        playersChecked += 1;

        const verdict = checkImpersonationPair(
          player.username,
          player.displayName,
        );
        if (!verdict.isImpersonator) continue;

        sightings.push({
          botId: result.bot.botId,
          botName: result.bot.name,
          host: result.bot.host,
          userId: player.userId,
          username: player.username,
          displayName: player.displayName,
          isCloseToBotName: verdict.isCloseToBotName,
          method: verdict.method,
          isBlocked: player.isBlocked,
          hasTrade: player.hasTrade,
        });
      }
    }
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
