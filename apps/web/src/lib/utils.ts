import Decimal from "decimal.js";

export const abbreviatePrice = (price: string) => {
  const decimaledPrice = new Decimal(price);

  if (decimaledPrice.gte(1_000_000)) {
    return `${decimaledPrice.dividedBy(1_000_000).toFixed(2)}M`;
  } else if (decimaledPrice.gte(1_000)) {
    return `${decimaledPrice.dividedBy(1_000).toFixed(2)}K`;
  } else if (decimaledPrice.gte(1)) {
    return decimaledPrice.toFixed(1);
  } else {
    // Sub-1 prices (e.g. 0.15) must keep their decimals, not round to "0"
    return decimaledPrice.toDP(2).toString();
  }
};
