import { inventoryUpdateSchema } from './messages';

export const CHANNELS = {
  'inventory:update': inventoryUpdateSchema,
} as const;

export type ChannelName = keyof typeof CHANNELS;
