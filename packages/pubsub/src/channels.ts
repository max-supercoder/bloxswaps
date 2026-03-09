import { itemQuantityMessageSchema } from './messages';

export const CHANNELS = {
  'item:quantity': itemQuantityMessageSchema,
} as const;

export type ChannelName = keyof typeof CHANNELS;
