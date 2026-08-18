import type { ItemDetails } from "@bloxswaps/database";

// Chroma is a boolean column, not a rarity, so its colours sit beside the rarity map rather than in it
export const CHROMA_BORDER =
  "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";
export const CHROMA_COLOR = "#FE02D3";

const RARITY_COLOR: Record<ItemDetails["rarity"], string> = {
  UNIQUE: "#D4AF37",
  ANCIENT: "#7952c2",
  GODLY: "#9932CC",
  VINTAGE: "#FFD700",
  LEGENDARY: "#B22222",
  RARE: "#3CB371",
  UNCOMMON: "#4169E1",
  COMMON: "#A9A9A9",
  HALLOWEEN: "#FF7518",
  CHRISTMAS: "#C41E3A",
};

// The tint behind a card. Same base as the rarity colour at low alpha over the dark panel.
const RARITY_TINT: Record<ItemDetails["rarity"], string> = {
  UNIQUE: "rgba(212,175,55,0.05)",
  ANCIENT: "rgba(121,82,194,0.08)",
  GODLY: "rgba(153,50,204,0.08)",
  VINTAGE: "rgba(255,215,0,0.05)",
  LEGENDARY: "rgba(178,34,34,0.08)",
  RARE: "rgba(60,179,113,0.08)",
  UNCOMMON: "rgba(65,105,225,0.08)",
  COMMON: "rgba(169,169,169,0.05)",
  HALLOWEEN: "rgba(255,117,24,0.08)",
  CHRISTMAS: "rgba(196,30,58,0.08)",
};

export const rarityColor = (
  rarity: ItemDetails["rarity"],
  chroma: ItemDetails["chroma"],
): string => (chroma ? CHROMA_COLOR : RARITY_COLOR[rarity]);

export const rarityGradient = (rarity: ItemDetails["rarity"]): string =>
  `linear-gradient(180deg, rgba(10,12,20,0.95) 0%, ${RARITY_TINT[rarity]} 100%)`;
