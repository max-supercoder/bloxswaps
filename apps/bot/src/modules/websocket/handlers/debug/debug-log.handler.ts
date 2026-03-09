import { Injectable } from "@nestjs/common";
import type { DebugLogMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class DebugLogHandler extends BaseEventHandler<DebugLogMessage> {
  readonly eventName = "debug_log" as const;

  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: DebugLogMessage): Promise<void> {
    if (process.env.NODE_ENV !== "development") return;

    const args = message.args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
    this.log(message.level === "error" ? "error" : message.level === "warn" ? "warn" : "info", `[BOT ${message.botId}] ${args}`);
  }
}
