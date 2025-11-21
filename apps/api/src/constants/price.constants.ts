import { Decimal } from '@prisma/client/runtime/library';

export const PRICE_SPREAD = new Decimal(0.07);
export const MIN_BUY_PRICE = new Decimal(1);
export const MIN_SELL_PRICE = new Decimal(2);
