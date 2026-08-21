import type { Bot, Prisma } from "@bloxswaps/database";
import type { ProvisionIdentity } from "@botops/src/types/emulator";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

// The six columns that make up a device. Never the proxy ones, and never wireguardConfig — that
// holds a peer private key, and everything read here is answered to the browser.
const IDENTITY_SELECT = {
  botId: true,
  androidId: true,
  phoneBrand: true,
  phoneModel: true,
  phoneMiit: true,
  phoneImei: true,
} satisfies Prisma.BotIdentitySelect;

export const readBotIdentities = (): Promise<ProvisionIdentity[]> =>
  getPrisma().botIdentity.findMany({ select: IDENTITY_SELECT });

/**
 * The identities of these accounts, in the order asked — the host cuts names[i] for identities[i].
 * An account with no row is refused rather than provisioned around: a clone cut without an identity
 * comes up wearing whatever the index wore before it, which is another account's device.
 */
export const readProvisionIdentities = async (
  botIds: Bot["id"][],
): Promise<ProvisionIdentity[]> => {
  const rows = await getPrisma().botIdentity.findMany({
    where: { botId: { in: botIds } },
    select: IDENTITY_SELECT,
  });
  const byBot = new Map<Bot["id"], ProvisionIdentity>(
    rows.map((row) => [row.botId, row]),
  );

  const missing = botIds.filter((botId) => !byBot.has(botId));
  if (missing.length > 0) {
    throw new RouteError(
      `No device identity on file for ${missing.join(", ")}, so nothing was provisioned`,
      400,
    );
  }

  return botIds.flatMap((botId) => byBot.get(botId) ?? []);
};
