import type { Bot, BotCookie } from "@bloxswaps/database";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

// The only writes the console makes. A cookie is a full account credential, so it is never logged
// and never leaves here except to the operator who asked for it.
export const readBotCookies = async (
  botId: Bot["id"],
): Promise<BotCookie[]> => {
  const prisma = getPrisma();
  const bot = await prisma.bot.findUnique({
    where: { id: botId },
    select: { id: true },
  });
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);

  return prisma.botCookie.findMany({
    where: { botId },
    orderBy: { id: "asc" },
  });
};

// Routes name a cookie by id and read its value here — the browser never has to send it back
export const readBotCookie = async (
  botId: Bot["id"],
  cookieId: BotCookie["id"],
): Promise<BotCookie> => {
  const row = (await readBotCookies(botId)).find(
    (entry) => entry.id === cookieId,
  );
  if (!row) throw new RouteError(`No cookie ${cookieId} on bot ${botId}`, 404);
  return row;
};

export const addBotCookie = (
  botId: Bot["id"],
  cookie: BotCookie["cookie"],
): Promise<BotCookie> =>
  getPrisma().botCookie.create({ data: { botId, cookie } });

export const updateBotCookie = async (
  cookieId: BotCookie["id"],
  cookie: BotCookie["cookie"],
): Promise<BotCookie> => {
  const [row] = await getPrisma().botCookie.updateManyAndReturn({
    where: { id: cookieId },
    data: { cookie },
  });
  if (!row) throw new RouteError(`No cookie ${cookieId}`, 404);
  return row;
};

export const deleteBotCookie = async (
  cookieId: BotCookie["id"],
): Promise<void> => {
  const { count } = await getPrisma().botCookie.deleteMany({
    where: { id: cookieId },
  });
  if (count === 0) throw new RouteError(`No cookie ${cookieId}`, 404);
};
