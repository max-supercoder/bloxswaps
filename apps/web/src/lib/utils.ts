import clsx, { ClassValue } from 'clsx';
import { Decimal } from 'decimal.js';
import { twMerge } from 'tailwind-merge';

/** Merge classes with tailwind-merge with clsx full feature */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const abbreviatePrice = (price: string) => {
  const decimaledPrice = new Decimal(price);

  if (decimaledPrice.gte(1_000_000)) {
    return `${decimaledPrice.dividedBy(1_000_000).toFixed(2)}M`;
  } else if (decimaledPrice.gte(1_000)) {
    return `${decimaledPrice.dividedBy(1_000).toFixed(2)}K`;
  } else if (decimaledPrice.gte(1)) {
    return decimaledPrice.toFixed(1);
  } else {
    return decimaledPrice.toFixed(0);
  }
};
