import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import Brand from "./_og/Brand";
import {
  COIN_ASSET,
  FALLBACK_ITEM_ASSET,
  GLYPH_BASE,
  LOGO_ASSET,
  MAX_TILES,
  OG_FALLBACK_ASSET,
} from "./_og/constants";
import {
  getProfile,
  loadAvatar,
  loadRemoteImage,
  readAssetDataUri,
  sellPrice,
} from "./_og/data";
import { loadRubikFonts } from "./_og/fonts";
import Header from "./_og/Header";
import InventoryGrid from "./_og/InventoryGrid";
import Shell from "./_og/Shell";
import Stats from "./_og/Stats";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "BloxSwaps user inventory";

// Re-fetch the profile snapshot at most every 5 minutes when a scraper hits the image.
// Next statically analyses this, so it has to be an inline literal — _og/constants.ts
// mirrors it as REVALIDATE for the fetch cache options.
export const revalidate = 300;

interface PageProps {
  params: Promise<{ username: string }>;
}

// Private/unavailable/not-found profiles serve the default site social image rather
// than a per-profile card that would leak whether the user exists.
async function fallbackImageResponse() {
  const og = await readFile(OG_FALLBACK_ASSET);
  return new Response(new Uint8Array(og), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": `public, max-age=${revalidate}`,
    },
  });
}

export default async function OpengraphImage({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) return fallbackImageResponse();

  const items = [...profile.inventory].sort(
    (a, b) => sellPrice(b) - sellPrice(a),
  );
  // Reserve the last slot for a "+N" tile when overflowing, so the grid stays 2 rows
  const hasMore = items.length > MAX_TILES;
  const tiles = items.slice(0, hasMore ? MAX_TILES - 1 : MAX_TILES);
  const hiddenCount = items.length - tiles.length;

  const glyphText =
    GLYPH_BASE +
    profile.robloxDisplayName +
    profile.robloxUsername +
    tiles.map((item) => item.type + item.displayName).join("");

  const [[logoSrc, coinSrc, fallbackItemSrc], fonts, avatarSrc, tileSrcs] =
    await Promise.all([
      Promise.all([
        readAssetDataUri(LOGO_ASSET),
        readAssetDataUri(COIN_ASSET),
        readAssetDataUri(FALLBACK_ITEM_ASSET),
      ]),
      loadRubikFonts(glyphText),
      loadAvatar(profile.avatarUrl, profile.robloxUserId),
      Promise.all(tiles.map((item) => loadRemoteImage(item.image))),
    ]);

  return new ImageResponse(
    <Shell>
      <Header profile={profile} avatarSrc={avatarSrc} coinSrc={coinSrc} />
      <Stats profile={profile} coinSrc={coinSrc} />
      <InventoryGrid
        tiles={tiles}
        tileSrcs={tileSrcs}
        fallbackItemSrc={fallbackItemSrc}
        coinSrc={coinSrc}
        hiddenCount={hiddenCount}
      />
      <Brand logoSrc={logoSrc} />
    </Shell>,
    fonts.length ? { ...size, fonts } : size,
  );
}
