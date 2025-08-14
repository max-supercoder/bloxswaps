
export const IMPERSONATION = {
  CORE_PATTERN: /(blox|box|bot)/, // run against a lowercased, normalized name
  SWAP_PATTERN: /s(?:w|vv)[ao]?p|s[ao]w?p/,
} as const;

export const NORMALIZATION_MAP = {
  underscore: /_/g,
  zeroToO: /0/g,
  fiveToS: /5/g,
  oneLikeToL: /[1li]/g,
  vvToW: /vv/g,
  repeatLetters: /([a-z])\1+/g,
} as const;
