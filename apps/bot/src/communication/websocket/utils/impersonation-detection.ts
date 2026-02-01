import { IMPERSONATION, NORMALIZATION_MAP } from "../../../constants/impersonation.constants.js";

export function normalizeRobloxName(name: string): string {
  return name
    .toLowerCase()
    .replace(NORMALIZATION_MAP.underscore, "")
    .replace(NORMALIZATION_MAP.zeroToO, "o")
    .replace(NORMALIZATION_MAP.fiveToS, "s")
    .replace(NORMALIZATION_MAP.oneLikeToL, "l")
    .replace(NORMALIZATION_MAP.vvToW, "w")
    .replace(NORMALIZATION_MAP.eToA, "a")
    .replace(NORMALIZATION_MAP.cToS, "s")
    .replace(NORMALIZATION_MAP.repeatLetters, "$1");
}

export interface ImpersonationResult {
  isImpersonator: boolean;
  hasCore: boolean;
  hasSwap: boolean;
}

export function checkImpersonation(name: string): ImpersonationResult {
  const norm = normalizeRobloxName(name);
  const hasCore = IMPERSONATION.CORE_PATTERN.test(norm);
  const hasSwap = IMPERSONATION.SWAP_PATTERN.test(norm);
  return {
    isImpersonator: hasCore && hasSwap,
    hasCore,
    hasSwap,
  };
}

export function isImpersonator(name: string): boolean {
  return checkImpersonation(name).isImpersonator;
}
