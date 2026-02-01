export const IMPERSONATION = {
  CORE_PATTERN: /(blox|box|bot|plox|pox)/,
  SWAP_PATTERN: /(?:s?(?:w|vv)(?:a|o)?(?:p|b)s?|s?[ao]w?(?:p|b)s?)/,
} as const;

export const NORMALIZATION_MAP = {
  underscore: /_/g,
  zeroToO: /0/g,
  fiveToS: /5/g,
  oneLikeToL: /[1li]/g,
  vvToW: /vv/g,
  eToA: /e/g,
  cToS: /c/g,
  repeatLetters: /([a-z])\1+/g,
} as const;
