import { UpdateItemDetailsMessage } from '../../schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

export class UpdateItemDetailsHandler extends BaseEventHandler<UpdateItemDetailsMessage> {
  readonly eventName = 'update_item_details';

  async handle(message: UpdateItemDetailsMessage, context: EventContext): Promise<void> {
    try {
      const itemCount = Object.keys(message.items || {}).length;

      if (itemCount === 0) {
        this.log('warn', 'Received empty item details payload', { botId: (message as any).botId });
        return;
      }

      this.log('info', 'Processing item details update', {
        botId: (message as any).botId,
        itemCount,
      });

      // Forward to inventory service: expects Record<inGameName, ItemDetails>
      await context.inventoryService.storeItemDetails({
        items: message.items,
      });

      this.log('info', 'Item details update processed successfully', { itemCount });
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: UpdateItemDetailsMessage): Promise<boolean> {
    if (!message.items || typeof message.items !== 'object') {
      this.log('warn', 'Invalid item details payload');
      return false;
    }
    return true;
  }
}
