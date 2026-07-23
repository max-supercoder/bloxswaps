import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import { abbreviatePrice } from "@web/src/lib/utils";
import { CARD_BORDER, TILE_H, TILE_W } from "./constants";
import { sellPrice } from "./data";

export default function ItemTile({
  item,
  src,
  coinSrc,
}: {
  item: InventoryItemDetailsResponseDto;
  src: string;
  coinSrc: string;
}) {
  const rarityColor = item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity);
  const ellipsis = {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  } as const;

  return (
    <div
      style={{
        width: TILE_W,
        height: TILE_H,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        borderRadius: 12,
        overflow: "hidden",
        background: getRarityGradient(item.rarity),
        border: `1px solid ${CARD_BORDER}`,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 6,
        }}
      >
        <img
          src={src}
          width={64}
          height={64}
          alt=""
          style={{ objectFit: "contain" }}
        />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "4px 8px 8px",
          background:
            "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0.35), transparent)",
        }}
      >
        <span
          style={{
            ...ellipsis,
            fontSize: 10,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            color: rarityColor,
          }}
        >
          {item.type}
        </span>
        <span
          style={{
            ...ellipsis,
            fontSize: 13,
            fontWeight: 600,
            color: "rgba(255,255,255,0.92)",
          }}
        >
          {item.displayName}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <img src={coinSrc} width={13} height={13} alt="coin" />
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.7)" }}>
            {abbreviatePrice(String(sellPrice(item)))}
          </span>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 3,
          background: item.chroma ? CHROMA_BORDER : rarityColor,
        }}
      />

      {item.userQuantity > 1 && (
        <div
          style={{
            position: "absolute",
            top: 6,
            right: 6,
            display: "flex",
            padding: "1px 7px",
            borderRadius: 7,
            background: "rgba(0,0,0,0.5)",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          x{item.userQuantity}
        </div>
      )}
    </div>
  );
}
