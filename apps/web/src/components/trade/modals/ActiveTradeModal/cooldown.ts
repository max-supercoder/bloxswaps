import type { PredictedCooldownSeconds } from "./types";

export function formatPredictedCooldown(
  predictedCooldownSeconds: PredictedCooldownSeconds,
  isPredicting: boolean,
): string {
  if (isPredicting) return "...";
  if (predictedCooldownSeconds == null) return "?";
  return `${predictedCooldownSeconds}s`;
}
