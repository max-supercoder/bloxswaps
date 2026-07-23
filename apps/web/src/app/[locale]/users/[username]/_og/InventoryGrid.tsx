import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import {
  CARD_BG,
  CARD_BORDER,
  GRID_GAP,
  MUTED,
  TILE_H,
  TILE_W,
} from "./constants";
import type { ImageSrc } from "./data";
import ItemTile from "./ItemTile";

function OverflowTile({ hiddenCount }: { hiddenCount: number }) {
  return (
    <div
      style={{
        width: TILE_W,
        height: TILE_H,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        background: CARD_BG,
        border: `1px solid ${CARD_BORDER}`,
        fontSize: 22,
        fontWeight: 700,
        color: MUTED,
      }}
    >
      +{hiddenCount}
    </div>
  );
}

export default function InventoryGrid({
  tiles,
  tileSrcs,
  fallbackItemSrc,
  coinSrc,
  hiddenCount,
}: {
  tiles: InventoryItemDetailsResponseDto[];
  tileSrcs: ImageSrc[];
  fallbackItemSrc: string;
  coinSrc: string;
  hiddenCount: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        width: "100%",
        gap: GRID_GAP,
        marginTop: 24,
        alignContent: "flex-start",
      }}
    >
      {tiles.length === 0 && (
        <span style={{ fontSize: 24, color: MUTED }}>
          No items in this inventory yet
        </span>
      )}
      {tiles.map((item, i) => (
        <ItemTile
          key={item.id}
          item={item}
          src={tileSrcs[i] ?? fallbackItemSrc}
          coinSrc={coinSrc}
        />
      ))}
      {hiddenCount > 0 && <OverflowTile hiddenCount={hiddenCount} />}
    </div>
  );
}
