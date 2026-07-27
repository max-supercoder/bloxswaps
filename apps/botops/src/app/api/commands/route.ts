import { assertCanRun } from "@botops/src/server/access";
import { parseCommand, sendCommand } from "@botops/src/server/bot-gateway";
import { respond } from "@botops/src/server/route";
import type { BotCommandAck } from "@botops/src/types/bot-command";

export const POST = (request: Request) =>
  respond(request, async (operator): Promise<BotCommandAck> => {
    const command = parseCommand(await request.json());
    assertCanRun(operator, command.name);

    // This line is the audit log's "who" until apps/api persists it. The payload itself stays out
    // of it — sendUserMessage and blockUserImmediately carry a player's name and Roblox user id.
    console.info("botops command", {
      actorEmail: operator.email,
      role: operator.role,
      command: command.name,
      botId: "botId" in command ? command.botId : null,
    });

    return sendCommand(command);
  });
