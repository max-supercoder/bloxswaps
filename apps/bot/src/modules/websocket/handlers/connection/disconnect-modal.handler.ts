import { Injectable } from "@nestjs/common";
import type { DisconnectModalMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles disconnect modal events sent from the Lua watcher
 * when Roblox shows a disconnect/kick dialog
 */
@Injectable()
export class DisconnectModalHandler extends BaseEventHandler<DisconnectModalMessage> {
  readonly eventName = "disconnect_modal";

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: DisconnectModalMessage): Promise<void> {
    const { botId, reason, title, body } = message;

    this.log("warn", "Disconnect modal detected, triggering reconnect", {
      botId,
      reason: reason ?? "unknown",
      title: title ?? "",
      body: body ?? "",
    });

    // Clear state so reconnect isn't throttled
    this.ctx.botService.clearReconnectState(botId);

    this.ctx.botService.tryReconnect(botId).catch((err: unknown) => {
      this.log("error", "Failed to reconnect after disconnect modal", {
        botId,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }
}
