import type { GiveawayResponseDto } from "@bloxswaps/dto";
import Decimal from "decimal.js";

export function featuredPrize(giveaway: GiveawayResponseDto) {
  return giveaway.items[0];
}

export function prizeName(giveaway: GiveawayResponseDto): string {
  const prize = featuredPrize(giveaway);
  return prize?.itemDetails?.displayName ?? prize?.itemDetailsId ?? "Prize";
}

// The single highest-value item, shown as the giveaway's headline prize.
export function heroPrize(giveaway: GiveawayResponseDto) {
  return giveaway.items.reduce((best, item) => {
    const value = new Decimal(
      item.itemDetails?.currentPrices?.marketPrice ?? 0,
    ).mul(item.quantity);
    const bestValue = new Decimal(
      best?.itemDetails?.currentPrices?.marketPrice ?? 0,
    ).mul(best?.quantity ?? 0);
    return value.gt(bestValue) ? item : best;
  }, giveaway.items[0]);
}

// Lists the first few prize names; `hasMore` is true when the giveaway has extras beyond them.
export function prizeNames(
  giveaway: GiveawayResponseDto,
  max = 3,
): { text: string; hasMore: boolean } {
  const shown = giveaway.items
    .slice(0, max)
    .map((item) => item.itemDetails?.displayName ?? item.itemDetailsId);
  return {
    text: shown.join(", "),
    hasMore: giveaway.items.length > shown.length,
  };
}

export function giveawayValue(giveaway: GiveawayResponseDto): Decimal {
  return giveaway.items.reduce((sum, item) => {
    const marketPrice = item.itemDetails?.currentPrices?.marketPrice;
    if (!marketPrice) return sum;
    return sum.add(new Decimal(marketPrice).mul(item.quantity));
  }, new Decimal(0));
}

export function isEnded(giveaway: GiveawayResponseDto): boolean {
  return new Date(giveaway.endsAt).getTime() <= Date.now();
}

export function hasStarted(giveaway: GiveawayResponseDto): boolean {
  return new Date(giveaway.startsAt).getTime() <= Date.now();
}

// All tasks completed; `completed` is only populated for the signed-in user.
export function isEntered(giveaway: GiveawayResponseDto): boolean {
  return (
    giveaway.tasks.length > 0 && giveaway.tasks.every((task) => task.completed)
  );
}

// Masked delay before a visited task auto-claims, mimicking server-side verification.
export const GIVEAWAY_TASK_VERIFY_MS = 20_000;
