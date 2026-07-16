import {
  balanceUpdateMessageSchema,
  botLobbyMessageSchema,
  inventoryRequestCompletedMessageSchema,
  itemQuantityMessageSchema,
  tradeStatusMessageSchema,
} from "./messages";

export const CHANNELS = {
  "inventory:request:completed": inventoryRequestCompletedMessageSchema,
  "item:quantity": itemQuantityMessageSchema,
  "trade:status": tradeStatusMessageSchema,
  "balance:update": balanceUpdateMessageSchema,
  "bot:lobby": botLobbyMessageSchema,
} as const;

export type ChannelName = keyof typeof CHANNELS;
