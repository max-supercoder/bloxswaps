import { TradeCancelReason } from "@bloxswaps/database";
import type { TradeResponseDto } from "@web/src/@types/api.responses";

export const TRADE_CANCELLATION_COOLDOWN = 60;
export const TRADE_CANCELLATION_WINDOW_SECONDS = 30 * 60;
export const TRADE_CANCELLATION_STEP_SECONDS = 30;
export const TRADE_CANCELLATION_MAX_SECONDS = 10 * 60;

const COUNTED_CANCELLATION_STATUSES = new Set([
  "CANCELLED",
  "PARTIALLY_COMPLETED",
]);
const PUNISHED_CANCEL_REASONS = new Set<TradeCancelReason>([
  TradeCancelReason.USER_CANCELLED,
  TradeCancelReason.DECLINED_IN_GAME,
]);

type CooldownTrade = Pick<
  TradeResponseDto,
  "status" | "cancelReason" | "updatedAt"
>;

function toValidTimestamp(
  value: Date | string | null | undefined,
): number | null {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function getCancellationCooldownRemainingFromHistory(
  trades: CooldownTrade[],
  now = new Date(),
): number {
  const nowTimestamp = now.getTime();
  const windowStartTimestamp =
    nowTimestamp - TRADE_CANCELLATION_WINDOW_SECONDS * 1000;

  let cancellationCount = 0;
  let latestCancellationTimestamp: number | null = null;

  for (const trade of trades) {
    if (!COUNTED_CANCELLATION_STATUSES.has(trade.status)) continue;
    if (!trade.cancelReason || !PUNISHED_CANCEL_REASONS.has(trade.cancelReason))
      continue;

    const updatedAtTimestamp = toValidTimestamp(trade.updatedAt);
    if (updatedAtTimestamp == null || updatedAtTimestamp < windowStartTimestamp)
      continue;

    cancellationCount += 1;
    if (
      latestCancellationTimestamp == null ||
      updatedAtTimestamp > latestCancellationTimestamp
    ) {
      latestCancellationTimestamp = updatedAtTimestamp;
    }
  }

  if (cancellationCount === 0 || latestCancellationTimestamp == null) return 0;

  const cooldownSeconds = Math.min(
    TRADE_CANCELLATION_MAX_SECONDS,
    TRADE_CANCELLATION_COOLDOWN +
      Math.max(0, cancellationCount - 1) * TRADE_CANCELLATION_STEP_SECONDS,
  );
  // Clamp to 0 so client/server clock skew (updatedAt in the future)
  // can't inflate the remaining cooldown past cooldownSeconds.
  const elapsedSeconds = Math.max(
    0,
    Math.floor((nowTimestamp - latestCancellationTimestamp) / 1000),
  );
  return Math.max(0, cooldownSeconds - elapsedSeconds);
}

export function getNextCancellationCooldownFromHistory(
  trades: CooldownTrade[],
  now = new Date(),
): number {
  const nowTimestamp = now.getTime();
  const windowStartTimestamp =
    nowTimestamp - TRADE_CANCELLATION_WINDOW_SECONDS * 1000;

  let cancellationCountInWindow = 0;

  for (const trade of trades) {
    if (!COUNTED_CANCELLATION_STATUSES.has(trade.status)) continue;
    if (!trade.cancelReason || !PUNISHED_CANCEL_REASONS.has(trade.cancelReason))
      continue;

    const updatedAtTimestamp = toValidTimestamp(trade.updatedAt);
    if (updatedAtTimestamp == null || updatedAtTimestamp < windowStartTimestamp)
      continue;

    cancellationCountInWindow += 1;
  }

  return Math.min(
    TRADE_CANCELLATION_MAX_SECONDS,
    TRADE_CANCELLATION_COOLDOWN +
      cancellationCountInWindow * TRADE_CANCELLATION_STEP_SECONDS,
  );
}
