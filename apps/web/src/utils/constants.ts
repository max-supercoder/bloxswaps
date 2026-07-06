export enum ItemRarity {
  UNIQUE = "UNIQUE",
  ANCIENT = "ANCIENT",
  CHROMA = "CHROMA",
  VINTAGE = "VINTAGE",
  GODLY = "GODLY",
  LEGENDARY = "LEGENDARY",
  RARE = "RARE",
  UNCOMMON = "UNCOMMON",
  COMMON = "COMMON",
  CHRISTMAS = "CHRISTMAS",
  HALLOWEEN = "HALLOWEEN",
}

// A seasonal event is stored as the item's `rarity` value (the event an item released in).
// Only CHRISTMAS and HALLOWEEN exist in the ItemRarity enum today — EASTER, VALENTINES and
// SUMMER are listed here so the seasonal filter surfaces them automatically once those enum
// values (and tagged items) are added
export const SEASONAL_EVENTS: { value: string; name: string }[] = [
  { value: "CHRISTMAS", name: "Christmas" },
  { value: "HALLOWEEN", name: "Halloween" },
  { value: "EASTER", name: "Easter" },
  { value: "VALENTINES", name: "Valentine's" },
  { value: "SUMMER", name: "Summer" },
];
