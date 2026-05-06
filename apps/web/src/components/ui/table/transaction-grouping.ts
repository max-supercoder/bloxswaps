interface GroupableTransaction {
  botTradeId: number | null;
  id: number;
  reason: string;
  tradeId: string | null;
}

export function getTransactionGroupKey(
  transaction: Pick<GroupableTransaction, "botTradeId" | "id" | "tradeId">,
) {
  if (!transaction.tradeId) {
    return `transaction:${transaction.id}`;
  }

  if (transaction.botTradeId != null) {
    return `trade:${transaction.tradeId}:bot:${transaction.botTradeId}`;
  }

  return `trade:${transaction.tradeId}:root`;
}

export function buildTransactionGrouping<T extends GroupableTransaction>(
  transactions: T[],
  selectedReasons: Set<string>,
) {
  const primaryTxIds = new Set<number>();
  const primaryTxIdByGroup = new Map<string, number>();
  const relativeCountByGroup = new Map<string, number>();

  for (const transaction of transactions) {
    if (!selectedReasons.has(transaction.reason)) {
      continue;
    }

    if (!transaction.tradeId) {
      primaryTxIds.add(transaction.id);
      continue;
    }

    const groupKey = getTransactionGroupKey(transaction);

    if (!primaryTxIdByGroup.has(groupKey)) {
      primaryTxIdByGroup.set(groupKey, transaction.id);
      primaryTxIds.add(transaction.id);
      continue;
    }

    relativeCountByGroup.set(
      groupKey,
      (relativeCountByGroup.get(groupKey) ?? 0) + 1,
    );
  }

  return {
    primaryTxIds,
    primaryTxIdByGroup,
    relativeCountByGroup,
  };
}
