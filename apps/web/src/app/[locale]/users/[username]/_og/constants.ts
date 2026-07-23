// Mirrors the route's `revalidate` segment config — that one has to stay an inline
// literal in opengraph-image.tsx because Next statically analyses it
export const REVALIDATE = 300;

export const BG = "#06080D";
export const CARD_BG = "rgba(255,255,255,0.03)";
export const CARD_BORDER = "rgba(255,255,255,0.06)";
export const MUTED = "rgba(255,255,255,0.4)";

// 8-per-row grid tuned to fit two rows inside the 1200×630 canvas
export const MAX_TILES = 16;
export const TILE_W = 128;
export const TILE_H = 132;
export const GRID_GAP = 8;

// Keeps a slow upstream (profile, fonts, images) from stalling the scraper past its own timeout
export const FETCH_TIMEOUT_MS = 6000;

// Printable ASCII, so every label/number/punctuation glyph is always in the font subset
export const GLYPH_BASE =
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";

// Brand assets are read off disk (not self-fetched over HTTP) so deployment protection
// or CDN quirks can't break them. Literal new URL()s are traced + bundled by Next.
export const LOGO_ASSET = new URL(
  "../../../../../../public/images/logo.png",
  import.meta.url,
);
export const COIN_ASSET = new URL(
  "../../../../../../public/images/coin.png",
  import.meta.url,
);
export const FALLBACK_ITEM_ASSET = new URL(
  "../../../../../../public/images/fallbackItemImage.png",
  import.meta.url,
);
export const OG_FALLBACK_ASSET = new URL(
  "../../../../../../public/images/og.jpg",
  import.meta.url,
);
