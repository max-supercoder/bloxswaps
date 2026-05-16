import {
  inventoryRequestCompletedMessageSchema,
  itemQuantityMessageSchema,
  tradeStatusMessageSchema,
} from "./messages";

export const CHANNELS = {
  "inventory:request:completed": inventoryRequestCompletedMessageSchema,
  "item:quantity": itemQuantityMessageSchema,
  "trade:status": tradeStatusMessageSchema,
} as const;

export type ChannelName = keyof typeof CHANNELS;
