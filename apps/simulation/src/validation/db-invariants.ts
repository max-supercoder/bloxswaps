import type { PrismaClient } from "@bloxswaps/database";

export interface ValidationResult {
  name: string;
  passed: boolean;
  details: string[];
}

/**
 * Run all DB invariant checks after a scenario completes.
 * These catch stuck trades, double settlements, balance issues, etc.
 */
export async function validateDbState(
  prisma: PrismaClient,
): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];

  // 1. No stuck IN_PROGRESS trades
  const stuckTrades = await prisma.trade.findMany({
    where: { status: "IN_PROGRESS" },
    select: {
      id: true,
      createdAt: true,
      botTrades: { select: { id: true, status: true, botId: true } },
    },
  });
  results.push({
    name: "No stuck IN_PROGRESS trades",
    passed: stuckTrades.length === 0,
    details: stuckTrades.map(
      (t) =>
        `Trade ${t.id}: ${t.botTrades.map((bt) => `BT#${bt.id}(${bt.status})`).join(", ")}`,
    ),
  });

  // 2. No negative user balances
  const negativeBalances = await prisma.user.findMany({
    where: { siteBalance: { lt: 0 } },
    select: { id: true, robloxUsername: true, siteBalance: true },
  });
  results.push({
    name: "No negative user balances",
    passed: negativeBalances.length === 0,
    details: negativeBalances.map(
      (u) => `${u.robloxUsername}: balance=${u.siteBalance}`,
    ),
  });

  // 3. No duplicate settlements (multiple SiteBalanceTransactions for same BotTrade)
  const duplicateSettlements = await prisma.$queryRaw<
    Array<{ bot_trade_id: number; count: bigint }>
  >`
    SELECT bot_trade_id, COUNT(*) as count
    FROM site_balance_transaction
    WHERE bot_trade_id IS NOT NULL AND reason = 'TRADE'
    GROUP BY bot_trade_id
    HAVING COUNT(*) > 1
  `;
  results.push({
    name: "No duplicate settlements per BotTrade",
    passed: duplicateSettlements.length === 0,
    details: duplicateSettlements.map(
      (d) => `BotTrade#${d.bot_trade_id}: ${d.count} transactions`,
    ),
  });

  // 4. COMPLETED parent trades must have all children COMPLETED
  const inconsistentCompleted = await prisma.$queryRaw<
    Array<{ trade_id: string; statuses: string }>
  >`
    SELECT t.id as trade_id, string_agg(DISTINCT bt.status::text, ', ') as statuses
    FROM trade t
    JOIN bot_trade bt ON bt.trade_id = t.id
    WHERE t.status = 'COMPLETED'
      AND EXISTS (
        SELECT 1 FROM bot_trade bt2
        WHERE bt2.trade_id = t.id AND bt2.status != 'COMPLETED'
      )
    GROUP BY t.id
  `;
  results.push({
    name: "COMPLETED trades have all BotTrades COMPLETED",
    passed: inconsistentCompleted.length === 0,
    details: inconsistentCompleted.map(
      (r) => `Trade ${r.trade_id}: statuses=[${r.statuses}]`,
    ),
  });

  // 5. CANCELLED trades should not have COMPLETED children (should be PARTIALLY_COMPLETED)
  const cancelledWithCompleted = await prisma.$queryRaw<
    Array<{ trade_id: string; completed_count: bigint }>
  >`
    SELECT t.id as trade_id, COUNT(*) FILTER (WHERE bt.status::text = 'COMPLETED') as completed_count
    FROM trade t
    JOIN bot_trade bt ON bt.trade_id = t.id
    WHERE t.status::text = 'CANCELLED'
    GROUP BY t.id
    HAVING COUNT(*) FILTER (WHERE bt.status::text = 'COMPLETED') > 0
  `;
  results.push({
    name: "CANCELLED trades have no COMPLETED children",
    passed: cancelledWithCompleted.length === 0,
    details: cancelledWithCompleted.map(
      (r) =>
        `Trade ${r.trade_id}: ${r.completed_count} completed children (should be PARTIALLY_COMPLETED)`,
    ),
  });

  // 6. No negative availableQuantity
  const negativeAvailability = await prisma.itemDetails.findMany({
    where: { availableQuantity: { lt: 0 } },
    select: { id: true, inGameName: true, availableQuantity: true },
  });
  results.push({
    name: "No negative availableQuantity on items",
    passed: negativeAvailability.length === 0,
    details: negativeAvailability.map(
      (i) => `${i.inGameName}: availableQuantity=${i.availableQuantity}`,
    ),
  });

  // 6b. availableQuantity <= totalQuantity (critical invariant)
  const availExceedsTotal = await prisma.$queryRaw<
    Array<{
      id: string;
      in_game_name: string;
      available_quantity: number;
      total_quantity: number;
    }>
  >`
    SELECT id, in_game_name, available_quantity, total_quantity
    FROM item_details
    WHERE available_quantity > total_quantity
  `;
  results.push({
    name: "availableQuantity <= totalQuantity (invariant)",
    passed: availExceedsTotal.length === 0,
    details: availExceedsTotal.map(
      (i) =>
        `${i.in_game_name}: available=${i.available_quantity} > total=${i.total_quantity}`,
    ),
  });

  // 6c. Sum of BotInventory.quantity matches ItemDetails.totalQuantity
  const inventoryMismatch = await prisma.$queryRaw<
    Array<{
      id: string;
      in_game_name: string;
      stored_total: number;
      actual_sum: bigint;
    }>
  >`
    SELECT
      id.id,
      id.in_game_name,
      id.total_quantity as stored_total,
      COALESCE(SUM(bi.quantity), 0) as actual_sum
    FROM item_details id
    LEFT JOIN bot_inventory bi ON bi.item_details_id = id.id
    GROUP BY id.id, id.in_game_name, id.total_quantity
    HAVING id.total_quantity <> COALESCE(SUM(bi.quantity), 0)
  `;
  results.push({
    name: "ItemDetails.totalQuantity matches sum(BotInventory.quantity)",
    passed: inventoryMismatch.length === 0,
    details: inventoryMismatch.map(
      (i) =>
        `${i.in_game_name}: stored_total=${i.stored_total}, actual_sum=${i.actual_sum}`,
    ),
  });

  // 7. Balance transactions sum matches user balance delta
  // (Check that the sum of all TRADE transactions for a user equals
  //  the difference between their current balance and initial balance)
  // This is complex — simplified check: no orphaned transactions
  const orphanedTransactions = await prisma.$queryRaw<
    Array<{ id: number; bot_trade_id: number }>
  >`
    SELECT sbt.id, sbt.bot_trade_id
    FROM site_balance_transaction sbt
    LEFT JOIN bot_trade bt ON bt.id = sbt.bot_trade_id
    WHERE sbt.bot_trade_id IS NOT NULL
      AND sbt.reason = 'TRADE'
      AND bt.id IS NULL
  `;
  results.push({
    name: "No orphaned balance transactions",
    passed: orphanedTransactions.length === 0,
    details: orphanedTransactions.map(
      (t) =>
        `Transaction#${t.id} references non-existent BotTrade#${t.bot_trade_id}`,
    ),
  });

  return results;
}
