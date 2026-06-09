import { ItemRarity } from "@web/src/utils/constants";
import Decimal from "decimal.js";

export function formatValue(value: Decimal) {
  try {
    const n = new Decimal(value || 0);
    if (n.isNaN()) return "-";
    return n.toNumber().toLocaleString(undefined, { maximumFractionDigits: 2 });
  } catch {
    return "-";
  }
}

export function rarityHex(rarity?: string, chroma?: boolean) {
  if (chroma) return "#FE02D3";
  switch ((rarity || "").toUpperCase()) {
    case ItemRarity.UNIQUE:
      return "#D4AF37";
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
    case ItemRarity.COMMON:
      return "#A9A9A9";
    default:
      return "#A9A9A9";
  }
}

export function itemHrefSlug(item: { slug: string; id?: string }) {
  if (!item.slug) {
    console.warn("[itemHrefSlug] missing slug", {
      id: item.id,
      keys: Object.keys(item),
      env: typeof window === "undefined" ? "server" : "client",
    });
  }
  return item.slug;
}

export function hexToRgba(hex: string, alpha = 1) {
  try {
    const h = hex.replace("#", "");
    const bigint = parseInt(
      h.length === 3
        ? h
            .split("")
            .map((c) => c + c)
            .join("")
        : h,
      16,
    );
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch {
    return `rgba(255,255,255,${alpha})`;
  }
}
