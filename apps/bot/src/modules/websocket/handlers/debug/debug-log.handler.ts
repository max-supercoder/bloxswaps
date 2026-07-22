import { Injectable } from "@nestjs/common";
import type { DebugLogMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";

// Lua log levels map onto the three BotLogger emits; verbose "print" collapses to info.
const LOG_LEVEL: Record<DebugLogMessage["level"], "info" | "warn" | "error"> = {
  print: "info",
  info: "info",
  warn: "warn",
  error: "error",
};

@Injectable()
export class DebugLogHandler extends BaseEventHandler<DebugLogMessage> {
  readonly eventName = "debug_log" as const;

  async handle(message: DebugLogMessage): Promise<void> {
    // "print" level = verbose hook output, only forward in development
    if (message.level === "print" && process.env.NODE_ENV !== "development")
      return;

    const args = message.args
      .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
      .join(" ");
    // botId as a flat field (was interpolated into the string); source separates Lua-relayed logs.
    this.log(LOG_LEVEL[message.level], args, {
      botId: message.botId,
      source: "lua",
    });
  }
}
