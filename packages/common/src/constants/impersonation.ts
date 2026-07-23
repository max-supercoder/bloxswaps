export const IMPERSONATION = {
  CORE_PATTERN: /(blox|box|bot|plox|pox)/,
  SWAP_PATTERN: /(?:s?w(?:a|o)?(?:p|b)s?|s[ao]w?(?:p|b)s?)/,
} as const;

export const NORMALIZATION_MAP = {
  // Usernames only allow `_`, but display names allow spaces and dots
  separators: /[_\s.]/g,
  // Strip a trailing number BEFORE the homoglyph swaps below, so a `950`/`985` tail isn't turned into
  // letters (0->o, 5->s) that then inflate the edit distance and hide an obvious squat
  trailingDigits: /\d+$/,
  zeroToO: /0/g,
  fiveToS: /5/g,
  oneLikeToL: /[1li]/g,
  vToW: /v/g,
  eToA: /e/g,
  cToS: /c/g,
  repeatLetters: /([a-z])\1+/g,
} as const;

// Bot-name stems + the creative "swap" substitutions squatters actually use (warp/spawn/swaq/swp)
export const BOT_NAME_STEMS = [
  "boxswap",
  "bloxswap",
  "bloxswaps",
  "boxswaps",
  "boxswapp",
  "boxswaq",
  "boxswp",
  "boxwarp",
  "boxwarps",
  "boxspawn",
  "botswap",
  "botswaps",
  "boxtrade",
  "bottrade",
  "boxtrader",
  "boxbot",
] as const;

// Auto-ban only on a tight match (exact stem or one edit away) - near-zero false positives
export const EDIT_DISTANCE_TIGHT = 1;
// Block + alert on a looser match (up to two edits) - higher recall, gates only reversible actions
export const EDIT_DISTANCE_THRESHOLD = 2;

// Front-scrambled squats (bloswapweapons, dxoswap) keep no whole stem, so detect (block, never ban) a
// brand root AND a swap token appearing anywhere within one Damerau edit of these
export const FUZZY_ROOTS = ["box", "blox"] as const;
export const FUZZY_SWAP_TOKENS = ["swap", "swaps"] as const;
