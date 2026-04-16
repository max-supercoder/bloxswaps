/**
 * Tracks Prisma/Postgres errors during contention scenarios.
 *
 * Postgres error codes we care about:
 * - 40P01: deadlock_detected
 * - 40001: serialization_failure
 * - 23505: unique_violation
 * - 25P02: in_failed_sql_transaction
 * Prisma error codes:
 * - P2034: Transaction failed due to write conflict or deadlock
 * - P2002: Unique constraint
 * - P2028: Transaction API error
 * - P2024: Timed out fetching a new connection
 */

export interface ContentionStats {
  totalAttempts: number;
  successes: number;
  deadlocks: number;
  serializationFailures: number;
  timeouts: number;
  itemUnavailable: number;
  otherErrors: number;
  transactionDurations: number[]; // successful transaction times
  failureDetails: Map<string, number>;
}

export function createContentionStats(): ContentionStats {
  return {
    totalAttempts: 0,
    successes: 0,
    deadlocks: 0,
    serializationFailures: 0,
    timeouts: 0,
    itemUnavailable: 0,
    otherErrors: 0,
    transactionDurations: [],
    failureDetails: new Map(),
  };
}

export function classifyError(err: unknown): {
  type:
    | "deadlock"
    | "serialization"
    | "timeout"
    | "unavailable"
    | "other";
  message: string;
} {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as any)?.code;
  const pgCode = (err as any)?.meta?.code;

  // Postgres deadlock
  if (pgCode === "40P01" || msg.includes("deadlock detected")) {
    return { type: "deadlock", message: msg };
  }
  // Postgres serialization failure
  if (pgCode === "40001" || msg.includes("could not serialize")) {
    return { type: "serialization", message: msg };
  }
  // Prisma transaction conflict/deadlock
  if (code === "P2034") {
    return { type: "deadlock", message: msg };
  }
  // Timeouts
  if (
    code === "P2024" ||
    msg.includes("Transaction already closed") ||
    msg.includes("Transaction not found") ||
    msg.includes("timeout")
  ) {
    return { type: "timeout", message: msg };
  }
  // Business logic: item unavailable
  if (
    msg.includes("no longer available") ||
    msg.includes("No items available")
  ) {
    return { type: "unavailable", message: msg };
  }
  return { type: "other", message: msg };
}

export function recordFailure(stats: ContentionStats, err: unknown): void {
  const { type, message } = classifyError(err);
  switch (type) {
    case "deadlock":
      stats.deadlocks++;
      break;
    case "serialization":
      stats.serializationFailures++;
      break;
    case "timeout":
      stats.timeouts++;
      break;
    case "unavailable":
      stats.itemUnavailable++;
      break;
    default:
      stats.otherErrors++;
  }
  // Capture first line of error for grouping
  const key = message.split("\n")[0].slice(0, 120);
  stats.failureDetails.set(key, (stats.failureDetails.get(key) ?? 0) + 1);
}

export function printContentionReport(
  label: string,
  stats: ContentionStats,
): void {
  const successRate =
    stats.totalAttempts > 0
      ? ((stats.successes / stats.totalAttempts) * 100).toFixed(1)
      : "0.0";

  const sorted = [...stats.transactionDurations].sort((a, b) => a - b);
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const p99 = percentile(sorted, 99);
  const max = sorted[sorted.length - 1] ?? 0;

  console.log(`  ${label} contention stats:`);
  console.log(`    Attempts:             ${stats.totalAttempts}`);
  console.log(`    Successes:            ${stats.successes} (${successRate}%)`);
  console.log(`    Deadlocks (40P01):    ${stats.deadlocks}`);
  console.log(`    Serialization fails:  ${stats.serializationFailures}`);
  console.log(`    Timeouts:             ${stats.timeouts}`);
  console.log(`    Item unavailable:     ${stats.itemUnavailable}`);
  console.log(`    Other errors:         ${stats.otherErrors}`);
  console.log(
    `    Tx duration (ms):     p50=${p50.toFixed(0)} p95=${p95.toFixed(0)} p99=${p99.toFixed(0)} max=${max.toFixed(0)}`,
  );

  if (stats.failureDetails.size > 0) {
    console.log(`    Failure breakdown:`);
    const sortedFailures = [...stats.failureDetails.entries()].sort(
      (a, b) => b[1] - a[1],
    );
    for (const [msg, count] of sortedFailures.slice(0, 5)) {
      console.log(`      (${count}x) ${msg}`);
    }
  }
  console.log("");
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}
