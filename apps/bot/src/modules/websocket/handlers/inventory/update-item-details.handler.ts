import { Injectable } from "@nestjs/common";
import type { UpdateItemDetailsMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class UpdateItemDetailsHandler extends BaseEventHandler<UpdateItemDetailsMessage> {
  readonly eventName = "update_item_details";

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: UpdateItemDetailsMessage): Promise<void> {
    const itemCount = Object.keys(message.items || {}).length;

    if (itemCount === 0) {
      this.log("info", "Received empty item details payload", {
        botId: message.botId,
      });
      return;
    }

    this.log("info", "Processing item details update", {
      botId: message.botId,
      itemCount: String(itemCount),
    });

    await this.ctx.inventoryService.storeItemDetails({
      items: message.items,
    });

    this.log("info", "Item details update processed successfully", {
      itemCount: String(itemCount),
    });
  }

  async validate(message: UpdateItemDetailsMessage): Promise<boolean> {
    if (!message.items || typeof message.items !== "object") {
      this.log("info", "Invalid item details payload");
      return false;
    }
    return true;
  }
}
