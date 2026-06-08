import type { GiveawayResponseDto } from "@bloxswaps/dto";
import Decimal from "decimal.js";

export function featuredPrize(g: GiveawayResponseDto) {
  return g.items[0];
}

export function prizeName(g: GiveawayResponseDto): string {
  const prize = featuredPrize(g);
  return prize?.itemDetails?.displayName ?? prize?.itemDetailsId ?? "Prize";
}

export function giveawayValue(g: GiveawayResponseDto): Decimal {
  return g.items.reduce((sum, item) => {
    const marketPrice = item.itemDetails?.currentPrices?.marketPrice;
    if (!marketPrice) return sum;
    return sum.add(new Decimal(marketPrice).mul(item.quantity));
  }, new Decimal(0));
}

export function isEnded(g: GiveawayResponseDto): boolean {
  return new Date(g.endsAt).getTime() <= Date.now();
}
