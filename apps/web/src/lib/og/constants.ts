export const BG = "#06080D";
export const CARD_BG = "rgba(255,255,255,0.03)";
export const CARD_BORDER = "rgba(255,255,255,0.06)";
export const MUTED = "rgba(255,255,255,0.4)";

export const CARD_WIDTH = 1200;
export const CARD_PADDING = 20;
export const HEADER_HEIGHT = 76;
export const STATS_HEIGHT = 90;
export const BRAND_HEIGHT = 46;

export const SECTION_GAP = 24;

export const TILE_W = 128;
export const TILE_H = 132;
export const GRID_GAP = 8;

export const GRID_COLUMNS = 8;

export const MAX_TILES = 48;

export function cardHeight(rows: number) {
  return (
    CARD_PADDING * 2 +
    HEADER_HEIGHT +
    STATS_HEIGHT +
    BRAND_HEIGHT +
    SECTION_GAP * 3 +
    rows * TILE_H +
    (rows - 1) * GRID_GAP
  );
}

export const FETCH_TIMEOUT_MS = 6000;

// The number of seconds a fetched font or profile response is cached for - set to 5 minutes
export const IMAGE_REVALIDATE = 300;

// Printable ASCII always requested from Google Fonts so static card text never renders as tofu
export const GLYPH_BASE =
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";

export const LOGO_ASSET = new URL(
  "../../../public/images/logo.png",
  import.meta.url,
);
export const COIN_ASSET = new URL(
  "../../../public/images/coin.png",
  import.meta.url,
);
export const FALLBACK_ITEM_ASSET = new URL(
  "../../../public/images/fallbackItemImage.png",
  import.meta.url,
);
