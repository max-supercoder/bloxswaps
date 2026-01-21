import type { UpdateItemDetailsMessage } from "../../schemas/index.js";
import { BaseEventHandler } from "../base-handler.js";

export class UpdateItemDetailsHandler extends BaseEventHandler<UpdateItemDetailsMessage> {
  readonly eventName = "update_item_details";

  async handle(message: UpdateItemDetailsMessage): Promise<void> {
    try {
      const itemCount = Object.keys(message.items || {}).length;

      if (itemCount === 0) {
        this.log("info", "Received empty item details payload", { botId: message.botId });
        return;
      }

      this.log("info", "Processing item details update", {
        botId: message.botId,
        itemCount,
      });

      // Forward to inventory service: expects Record<inGameName, ItemDetails>
      await this.inventoryService.storeItemDetails({
        items: message.items,
      });

      this.log("info", "Item details update processed successfully", { itemCount });
    } catch (error) {
      this.log("error", "Error processing item details update", { error });
    }
  }

  async validate(message: UpdateItemDetailsMessage): Promise<boolean> {
    if (!message.items || typeof message.items !== "object") {
      this.log("info", "Invalid item details payload");
      return false;
    }
    return true;
  }
}
