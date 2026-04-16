export interface HandlerMetric {
  eventType: string;
  botId: string;
  durationMs: number;
  success: boolean;
  error?: string;
  timestamp: number;
}

export interface DbQueryMetric {
  model: string;
  action: string;
  durationMs: number;
  timestamp: number;
}

export class MetricsCollector {
  private handlerMetrics: HandlerMetric[] = [];
  private dbQueryMetrics: DbQueryMetric[] = [];
  private startTime = Date.now();

  recordHandler(metric: HandlerMetric): void {
    this.handlerMetrics.push(metric);
  }

  recordDbQuery(metric: DbQueryMetric): void {
    this.dbQueryMetrics.push(metric);
  }

  reset(): void {
    this.handlerMetrics = [];
    this.dbQueryMetrics = [];
    this.startTime = Date.now();
  }

  getElapsedMs(): number {
    return Date.now() - this.startTime;
  }

  getHandlerMetrics(): HandlerMetric[] {
    return this.handlerMetrics;
  }

  getDbQueryMetrics(): DbQueryMetric[] {
    return this.dbQueryMetrics;
  }

  getHandlerErrors(): HandlerMetric[] {
    return this.handlerMetrics.filter((m) => !m.success);
  }

  /** Get percentile from sorted array */
  static percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, idx)];
  }

  /** Summarize handler metrics by event type */
  summarizeHandlers(): Map<
    string,
    {
      count: number;
      errors: number;
      p50: number;
      p95: number;
      p99: number;
      max: number;
    }
  > {
    const groups = new Map<string, number[]>();
    const errorCounts = new Map<string, number>();

    for (const m of this.handlerMetrics) {
      if (!groups.has(m.eventType)) {
        groups.set(m.eventType, []);
        errorCounts.set(m.eventType, 0);
      }
      groups.get(m.eventType)!.push(m.durationMs);
      if (!m.success)
        errorCounts.set(m.eventType, (errorCounts.get(m.eventType) ?? 0) + 1);
    }

    const result = new Map<
      string,
      {
        count: number;
        errors: number;
        p50: number;
        p95: number;
        p99: number;
        max: number;
      }
    >();
    for (const [type, durations] of groups) {
      durations.sort((a, b) => a - b);
      result.set(type, {
        count: durations.length,
        errors: errorCounts.get(type) ?? 0,
        p50: MetricsCollector.percentile(durations, 50),
        p95: MetricsCollector.percentile(durations, 95),
        p99: MetricsCollector.percentile(durations, 99),
        max: durations[durations.length - 1] ?? 0,
      });
    }
    return result;
  }

  /** Summarize DB queries by model.action */
  summarizeDbQueries(): Map<
    string,
    { count: number; p50: number; p95: number; p99: number; max: number }
  > {
    const groups = new Map<string, number[]>();

    for (const m of this.dbQueryMetrics) {
      const key = `${m.model}.${m.action}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(m.durationMs);
    }

    const result = new Map<
      string,
      { count: number; p50: number; p95: number; p99: number; max: number }
    >();
    for (const [key, durations] of groups) {
      durations.sort((a, b) => a - b);
      result.set(key, {
        count: durations.length,
        p50: MetricsCollector.percentile(durations, 50),
        p95: MetricsCollector.percentile(durations, 95),
        p99: MetricsCollector.percentile(durations, 99),
        max: durations[durations.length - 1] ?? 0,
      });
    }
    return result;
  }
}
