/**
 * Messaging Constants - Anti-censorship variations applied at send time.
 * The templates and wire types live in @bloxswaps/common (botops previews them).
 */

export const ANTI_CENSORSHIP_VARIATIONS = {
  Hi: ["H.i", "Hey", "To", "T.o"],
  your: ["your", "ur", "yr"],
  "has been": ["has been", "is", "was"],
  Please: ["Please", "Pls", "Plz"],
  Thanks: ["Thanks", "Thx", "Thank you"],
} as const;
