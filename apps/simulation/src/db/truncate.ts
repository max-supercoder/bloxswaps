import type { PrismaClient } from "@bloxswaps/database";

/**
 * Truncate all tables between scenarios.
 * Uses TRUNCATE CASCADE in dependency order.
 */
export async function truncateAll(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      site_balance_transaction,
      affiliate_trade,
      trade_item,
      bot_trade,
      trade,
      user_inventory,
      inventory_request,
      bot_inventory,
      price,
      item_details,
      bot,
      "user",
      bot_cookie,
      setting,
      ban,
      affiliate_code,
      stat_snapshot,
      passphrase,
      session
    CASCADE
  `);
}
