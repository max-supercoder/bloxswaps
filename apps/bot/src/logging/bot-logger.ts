import {
  ConsoleLogger,
  type ConsoleLoggerOptions,
  type LogLevel,
} from "@nestjs/common";

// NestJS emits a `log` level; CloudWatch reads cleaner with a standard `info`.
const LEVEL_ALIAS: Partial<Record<LogLevel, string>> = { log: "info" };

// One flat JSON object per line for CloudWatch Logs Insights. Overrides printMessages (NOT
// printAsJson): the stock logger splits `log("msg", { fields })` into two lines and routes a
// `error("msg", errOrObj)` object into the context slot. Folding every message arg + the context
// slot + the error stack into a single object lifts structured fields (botTradeId, robloxUserId…)
// to the top level so Insights can `filter botTradeId = "…"` with no parse step. `message` stays a
// plain string on every line, keeping it a stable column. Synchronous by design — a crash/saturation
// forensic log must never buffer away its final lines.
export class BotLogger extends ConsoleLogger {
  // Bound once — the inherited replacer renders nested Error/Map/Set/bigint fields via util.inspect.
  private readonly replacer = this.stringifyReplacer.bind(this);

  protected printMessages(
    messages: unknown[],
    context = "",
    logLevel: LogLevel = "log",
    writeStreamType?: "stdout" | "stderr",
    errorStack?: unknown,
  ): void {
    if (!this.options.json) {
      super.printMessages(
        messages,
        context,
        logLevel,
        writeStreamType,
        errorStack,
      );
      return;
    }

    const entry: Record<string, unknown> = {};
    const level = LEVEL_ALIAS[logLevel] ?? logLevel;
    const timestamp = new Date().toISOString();
    const stream =
      writeStreamType === "stderr" ? process.stderr : process.stdout;

    // The whole entry build is inside the try: a hostile data field (throwing getter, circular ref)
    // must never take a log call down on a trade handler's hot path.
    try {
      for (const message of messages) this.fold(entry, message);
      this.fold(entry, context, "context"); // error(msg, obj) routes obj here
      // Logger-owned fields set last so a data key can never shadow them.
      entry.level = level;
      entry.timestamp = timestamp;
      entry.pid = process.pid;
      if (errorStack) entry.stack ??= errorStack;
      stream.write(`${JSON.stringify(entry, this.replacer)}\n`);
    } catch {
      stream.write(
        `${JSON.stringify({ level, timestamp, message: "unserializable log entry" })}\n`,
      );
    }
  }

  private fold(
    entry: Record<string, unknown>,
    value: unknown,
    stringKey = "message",
  ): void {
    if (value === undefined || value === null || value === "") return;
    if (value instanceof Error) {
      entry.err = value.message;
      entry.stack ??= value.stack;
      return;
    }
    if (typeof value === "object") {
      Object.assign(entry, value);
      return;
    }
    if (stringKey === "message" && typeof entry.message === "string")
      entry.message = `${entry.message} ${String(value)}`;
    else entry[stringKey] = String(value);
  }
}

// Single-line JSON in prod (what the CloudWatch agent ships); pretty, colorized output in dev.
export const createBotLogger = (options?: ConsoleLoggerOptions): BotLogger => {
  const isProduction = process.env.NODE_ENV === "production";
  return new BotLogger({
    json: isProduction,
    colors: !isProduction,
    ...options,
  });
};
