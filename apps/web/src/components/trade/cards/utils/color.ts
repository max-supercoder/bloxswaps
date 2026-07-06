import { ItemRarity } from "@web/src/utils/constants";

/** Shared chroma rainbow border gradient */
export const CHROMA_BORDER =
  "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";

/** Chroma accent color */
export const CHROMA_COLOR = "#FE02D3";

/** Chroma rainbow conic gradient, for dots/indicators */
export const CHROMA_CONIC =
  "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)";

export const getRarityGradient = (rarity: string): string => {
  switch (rarity) {
    case ItemRarity.UNIQUE:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(212,175,55,0.05) 100%)";
    case ItemRarity.CHROMA:
      return "linear-gradient(180deg, rgba(10,12,20,0.9) 0%, rgba(217,0,0,0.03) 20%, rgba(224,218,50,0.03) 40%, rgba(1,216,3,0.03) 60%, rgba(0,208,218,0.03) 80%, rgba(62,15,214,0.03) 100%)";
    case ItemRarity.ANCIENT:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(121,82,194,0.08) 100%)";
    case ItemRarity.GODLY:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(153,50,204,0.08) 100%)";
    case ItemRarity.VINTAGE:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(255,215,0,0.05) 100%)";
    case ItemRarity.LEGENDARY:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(178,34,34,0.08) 100%)";
    case ItemRarity.RARE:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(60,179,113,0.08) 100%)";
    case ItemRarity.UNCOMMON:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(65,105,225,0.08) 100%)";
    default:
      return "linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(169,169,169,0.05) 100%)";
  }
};

export const getRarityColor = (rarity: string): string => {
  switch (rarity) {
    case ItemRarity.UNIQUE:
      return "#D4AF37";
    case ItemRarity.CHROMA:
      return "#FE02D3";
    case ItemRarity.ANCIENT:
      return "#7952c2";
    case ItemRarity.GODLY:
      return "#9932CC";
    case ItemRarity.VINTAGE:
      return "#FFD700";
    case ItemRarity.LEGENDARY:
      return "#B22222";
    case ItemRarity.RARE:
      return "#3CB371";
    case ItemRarity.UNCOMMON:
      return "#4169E1";
    // Seasonal event colours (an item's event is carried by its rarity value)
    case ItemRarity.CHRISTMAS:
      return "#37B24D";
    case ItemRarity.HALLOWEEN:
      return "#F76707";
    case "EASTER":
      return "#9775FA";
    case "VALENTINES":
      return "#F06595";
    case "SUMMER":
      return "#FCC419";
    default:
      return "#A9A9A9";
  }
};
