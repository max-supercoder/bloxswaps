import { itemQuantitySchema } from './messages';

export const CHANNELS = {
  'item:quantity': itemQuantitySchema,
} as const;

export type ChannelName = keyof typeof CHANNELS;
