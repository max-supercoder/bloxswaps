import type { MetricsCollector } from "./collector";
import type { ValidationResult } from "../validation/db-invariants";

export function printMetricsReport(
  scenarioName: string,
  collector: MetricsCollector,
  tradeCount: number,
  completedCount: number,
  cancelledCount: number,
): void {
  const elapsed = (collector.getElapsedMs() / 1000).toFixed(1);
  const errors = collector.getHandlerErrors();

  console.log("");
  console.log(`${"=".repeat(60)}`);
  console.log(`  Scenario: ${scenarioName}`);
  console.log(`${"=".repeat(60)}`);
  console.log(`  Duration:     ${elapsed}s`);
  console.log(`  Trades:       ${tradeCount} created`);
  console.log(`  Completed:    ${completedCount}`);
  console.log(`  Cancelled:    ${cancelledCount}`);
  console.log(
    `  Completion:   ${tradeCount > 0 ? ((completedCount / tradeCount) * 100).toFixed(1) : 0}%`,
  );
  console.log(`  Errors:       ${errors.length}`);
  console.log("");

  // Handler performance
  const handlerSummary = collector.summarizeHandlers();
  if (handlerSummary.size > 0) {
    console.log("  Handler Performance (ms):");
    console.log(
      `  ${"Event".padEnd(28)} ${"Count".padStart(6)} ${"Err".padStart(4)} ${"p50".padStart(6)} ${"p95".padStart(6)} ${"p99".padStart(6)} ${"max".padStart(6)}`,
    );
    console.log(`  ${"-".repeat(62)}`);
    for (const [type, stats] of handlerSummary) {
      console.log(
        `  ${type.padEnd(28)} ${String(stats.count).padStart(6)} ${String(stats.errors).padStart(4)} ${stats.p50.toFixed(0).padStart(6)} ${stats.p95.toFixed(0).padStart(6)} ${stats.p99.toFixed(0).padStart(6)} ${stats.max.toFixed(0).padStart(6)}`,
      );
    }
    console.log("");
  }

  // DB query performance (top 15 by count)
  const dbSummary = collector.summarizeDbQueries();
  if (dbSummary.size > 0) {
    const sorted = [...dbSummary.entries()].sort(
      (a, b) => b[1].count - a[1].count,
    );
    console.log("  DB Query Performance (ms, top 15):");
    console.log(
      `  ${"Model.Action".padEnd(35)} ${"Count".padStart(6)} ${"p50".padStart(6)} ${"p95".padStart(6)} ${"p99".padStart(6)} ${"max".padStart(6)}`,
    );
    console.log(`  ${"-".repeat(65)}`);
    for (const [key, stats] of sorted.slice(0, 15)) {
      console.log(
        `  ${key.padEnd(35)} ${String(stats.count).padStart(6)} ${stats.p50.toFixed(0).padStart(6)} ${stats.p95.toFixed(0).padStart(6)} ${stats.p99.toFixed(0).padStart(6)} ${stats.max.toFixed(0).padStart(6)}`,
      );
    }
    console.log("");
  }

  // Errors
  if (errors.length > 0) {
    console.log("  Errors:");
    const errorGroups = new Map<string, number>();
    for (const e of errors) {
      const key = `[${e.eventType}] ${e.error ?? "unknown"}`;
      errorGroups.set(key, (errorGroups.get(key) ?? 0) + 1);
    }
    for (const [msg, count] of errorGroups) {
      console.log(`    - ${msg} (${count}x)`);
    }
    console.log("");
  }
}

export function printValidationResults(results: ValidationResult[]): void {
  console.log("  Validation:");
  let allPassed = true;
  for (const r of results) {
    const icon = r.passed ? "PASS" : "FAIL";
    console.log(`    [${icon}] ${r.name}`);
    if (!r.passed && r.details.length > 0) {
      allPassed = false;
      for (const d of r.details.slice(0, 5)) {
        console.log(`           ${d}`);
      }
      if (r.details.length > 5) {
        console.log(`           ... and ${r.details.length - 5} more`);
      }
    }
  }
  if (allPassed) {
    console.log("    All checks passed!");
  }
  console.log("");
}
