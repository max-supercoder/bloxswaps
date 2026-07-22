import {
  BOT_NAME_STEMS,
  EDIT_DISTANCE_THRESHOLD,
  EDIT_DISTANCE_TIGHT,
  FUZZY_ROOTS,
  FUZZY_SWAP_TOKENS,
  IMPERSONATION,
  NORMALIZATION_MAP,
} from "../constants/impersonation";

function normalizeRobloxName(name: string): string {
  return name
    .toLowerCase()
    .replace(NORMALIZATION_MAP.separators, "")
    .replace(NORMALIZATION_MAP.trailingDigits, "")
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
 * Damerau-Levenshtein (optimal string alignment) edit distance. Unlike plain Levenshtein it charges an
 * adjacent transposition as ONE edit, which is exactly how squatters mangle names (box->bxo, swap->sawp).
 */
function damerau(a: string, b: string): number {
  const aLen = a.length;
  const bLen = b.length;

  // dist[i][j] = edit distance between the first i chars of `a` and the first j chars of `b`, filled in
  // from the smaller prefixes so each cell only reads answers already computed above/left of it.
  const dist: number[][] = Array.from({ length: aLen + 1 }, () =>
    new Array<number>(bLen + 1).fill(0),
  );
  // Base case: turning an i-char prefix into the empty string (or vice versa) costs i single edits.
  for (let i = 0; i <= aLen; i++) dist[i][0] = i;
  for (let j = 0; j <= bLen; j++) dist[0][j] = j;

  for (let i = 1; i <= aLen; i++) {
    for (let j = 1; j <= bLen; j++) {
      const aChar = a[i - 1];
      const bChar = b[j - 1];

      // Cheapest of the three basic edits that lands on this cell.
      const deletion = dist[i - 1][j] + 1;
      const insertion = dist[i][j - 1] + 1;
      const substitution = dist[i - 1][j - 1] + (aChar === bChar ? 0 : 1);
      dist[i][j] = Math.min(deletion, insertion, substitution);

      // If the last two chars are each other's swap (…xy vs …yx), fixing it is one edit, not two.
      const isAdjacentSwap =
        i > 1 && j > 1 && aChar === b[j - 2] && a[i - 2] === bChar;
      if (isAdjacentSwap)
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
    }
  }

  return dist[aLen][bLen];
}

// True if any window of `name` is within `maxDistance` (Damerau) of `target`.
function fuzzyContains(
  name: string,
  target: string,
  maxDistance: number,
): boolean {
  for (
    let len = Math.max(2, target.length - 1);
    len <= target.length + 1;
    len++
  )
    for (let i = 0; i + len <= name.length; i++)
      if (damerau(name.slice(i, i + len), target) <= maxDistance) return true;
  return false;
}

// 2 = tight (exact stem or one edit away — the only signal that should auto-ban), 1 = loose (within the
// wider threshold — enough to block + alert), 0 = not close.
function botNameCloseness(normalizedName: string): 0 | 1 | 2 {
  const stripped = stripDigits(normalizedName);
  // Tight (auto-ban + login-block) must be near-zero false-positive: only an exact stem or a one-edit
  // typo that still starts with 'b', so "hotswaps" (1 edit from "botswaps") stays loose, not banned.
  const startsLikeBot = stripped.startsWith("b");
  let loose = false;

  for (const stem of NORMALIZED_BOT_NAME_STEMS) {
    if (stripped === stem) return 2;
    const distance = damerau(stripped, stem);
    if (startsLikeBot && distance <= EDIT_DISTANCE_TIGHT) return 2;
    if (stripped.includes(stem) || distance <= EDIT_DISTANCE_THRESHOLD)
      loose = true;
  }

  return loose ? 1 : 0;
}

// A brand root AND a swap token both present (front-scrambled squats that keep no whole stem). Detect
// only — never tight enough to auto-ban.
function hasFuzzyBrandAndSwap(stripped: string): boolean {
  return (
    FUZZY_ROOTS.some((root) => fuzzyContains(stripped, root, 1)) &&
    FUZZY_SWAP_TOKENS.some((token) => fuzzyContains(stripped, token, 1))
  );
}

// Human-readable reason for the impersonation alert, joined with "+" when several signals fire. Ordered
// pattern -> editdist -> fuzzy so the legacy label strings ("pattern", "editdist", "pattern+editdist")
// are preserved for the pre-existing signals and "fuzzy" is added for the new conjunction path.
function detectionMethod(signals: {
  pattern: boolean;
  editDistance: boolean;
  fuzzy: boolean;
}): string {
  const reasons: string[] = [];
  if (signals.pattern) reasons.push("pattern");
  if (signals.editDistance) reasons.push("editdist");
  if (signals.fuzzy) reasons.push("fuzzy");
  return reasons.join("+");
}

export function checkImpersonation(name: string) {
  const norm = normalizeRobloxName(name);
  const hasPattern =
    IMPERSONATION.CORE_PATTERN.test(norm) &&
    IMPERSONATION.SWAP_PATTERN.test(norm);
  const closeness = botNameCloseness(norm);
  const hasFuzzy = hasFuzzyBrandAndSwap(stripDigits(norm));

  return {
    // Wide tier — gates blocking + alerting.
    isImpersonator: hasPattern || closeness > 0 || hasFuzzy,
    // Tight tier — the only signal callers should auto-ban on.
    isCloseToBotName: closeness === 2,
    // Which signal(s) matched, for the alert. Empty when not an impersonator.
    method: detectionMethod({
      pattern: hasPattern,
      editDistance: closeness > 0,
      fuzzy: hasFuzzy,
    }),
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

// Combined verdict over both names. isCloseToBotName is true if EITHER name is tight — so a scrambled
// username can't mask a display name that is an exact bot stem and downgrade a deserved ban to a block.
export function checkImpersonationPair(username: string, displayName: string) {
  const u = checkImpersonation(username);
  const d = checkImpersonation(displayName);
  // Label from the tighter match so a display-name exact stem isn't reported under a fuzzy username's
  // weaker method; otherwise from whichever name is the impersonator.
  const primary =
    u.isCloseToBotName || (!d.isCloseToBotName && u.isImpersonator) ? u : d;
  return {
    isImpersonator: u.isImpersonator || d.isImpersonator,
    isCloseToBotName: u.isCloseToBotName || d.isCloseToBotName,
    method: primary.method,
  };
}
