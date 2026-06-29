import {
  BOT_NAME_STEMS,
  EDIT_DISTANCE_THRESHOLD,
  IMPERSONATION,
  NORMALIZATION_MAP,
} from "../constants/impersonation";

function normalizeRobloxName(name: string): string {
  return name
    .toLowerCase()
    .replace(NORMALIZATION_MAP.underscore, "")
    .replace(NORMALIZATION_MAP.zeroToO, "o")
    .replace(NORMALIZATION_MAP.fiveToS, "s")
    .replace(NORMALIZATION_MAP.oneLikeToL, "l")
    .replace(NORMALIZATION_MAP.vToW, "w")
    .replace(NORMALIZATION_MAP.eToA, "a")
    .replace(NORMALIZATION_MAP.cToS, "s")
    .replace(NORMALIZATION_MAP.repeatLetters, "$1");
}

// Stems normalized up front so the checks compare in the same space as the input.
const NORMALIZED_BOT_NAME_STEMS = BOT_NAME_STEMS.map((stem) =>
  normalizeRobloxName(stem),
);

const REMAINING_DIGITS = /\d+/g;

function stripDigits(name: string): string {
  return name.replace(REMAINING_DIGITS, "");
}

/**
 * Standard Levenshtein edit distance between two strings.
 * Uses O(min(m,n)) space with two alternating rows.
 */
function levenshtein(a: string, b: string): number {
  if (a.length > b.length) [a, b] = [b, a];

  const m = a.length;
  const n = b.length;

  let prev = new Array<number>(m + 1);
  let curr = new Array<number>(m + 1);

  for (let j = 0; j <= m; j++) prev[j] = j;

  for (let i = 1; i <= n; i++) {
    curr[0] = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[j - 1] === b[i - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }

  return prev[m];
}

function isCloseToBotName(normalizedName: string): boolean {
  const stripped = stripDigits(normalizedName);
  const startsLikeBot = normalizedName.startsWith("b");

  for (const stem of NORMALIZED_BOT_NAME_STEMS) {
    // A name that contains a bot name outright is an instant match.
    if (stripped.includes(stem)) return true;
    // Otherwise catch near-misses (homoglyph/typo variants) by edit distance.
    if (startsLikeBot && levenshtein(stripped, stem) <= EDIT_DISTANCE_THRESHOLD)
      return true;
  }

  return false;
}

export function checkImpersonation(name: string) {
  const norm = normalizeRobloxName(name);
  const hasCore = IMPERSONATION.CORE_PATTERN.test(norm);
  const hasSwap = IMPERSONATION.SWAP_PATTERN.test(norm);
  const closeToBot = isCloseToBotName(norm);

  return {
    isImpersonator: (hasCore && hasSwap) || closeToBot,
    hasCore,
    hasSwap,
    isCloseToBotName: closeToBot,
  };
}

export function isImpersonatingOfficial(
  username: string,
  displayName: string,
): boolean {
  return (
    checkImpersonation(username).isImpersonator ||
    checkImpersonation(displayName).isImpersonator
  );
}
