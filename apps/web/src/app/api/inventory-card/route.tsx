import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import { routing } from "@web/src/i18n/routing";
import Brand from "@web/src/lib/og/Brand";
import {
  CARD_WIDTH,
  COIN_ASSET,
  cardHeight,
  FALLBACK_ITEM_ASSET,
  GLYPH_BASE,
  GRID_COLUMNS,
  LOGO_ASSET,
  MAX_TILES,
} from "@web/src/lib/og/constants";
import {
  getOwnProfile,
  loadAvatar,
  loadRemoteImage,
  readAssetDataUri,
  sellPrice,
} from "@web/src/lib/og/data";
import { loadRubikFonts } from "@web/src/lib/og/fonts";
import Header from "@web/src/lib/og/Header";
import InventoryGrid from "@web/src/lib/og/InventoryGrid";
import Shell from "@web/src/lib/og/Shell";
import Stats from "@web/src/lib/og/Stats";
import { cookies } from "next/headers";
import { ImageResponse } from "next/og";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

// ImageResponse defaults to a public, year-long cache-control. The card is rendered from the
// caller's own session and the URL does not vary by user, so a shared cache would leak it.
const PRIVATE_HEADERS = { "cache-control": "private, no-store, max-age=0" };

export async function GET(request: Request) {
  const sessionId = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!sessionId) return new Response("Unauthorized", { status: 401 });

  let profile: Awaited<ReturnType<typeof getOwnProfile>>;
  try {
    profile = await getOwnProfile(sessionId);
  } catch (error) {
    console.error("Inventory card profile lookup failed", error);
    return new Response("Bad Gateway", { status: 502 });
  }
  if (!profile) return new Response("Unauthorized", { status: 401 });

  const requested = new URL(request.url).searchParams.get("locale");
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.INVENTORY_TRACKER.EXPORT",
  });

  const items = [...profile.inventory].sort(
    (a, b) => sellPrice(b) - sellPrice(a),
  );
  // Reserve the last slot for a "+N" tile when overflowing, so the grid never spills a row
  const hasMore = items.length > MAX_TILES;
  const tiles = items.slice(0, hasMore ? MAX_TILES - 1 : MAX_TILES);
  const hiddenCount = items.length - tiles.length;
  const rows = Math.max(
    1,
    Math.ceil((tiles.length + (hasMore ? 1 : 0)) / GRID_COLUMNS),
  );

  const labels = {
    inventoryValue: t("CARD_INVENTORY_VALUE"),
    items: t("CARD_ITEMS"),
    trades: t("CARD_TRADES"),
    valueTraded: t("CARD_VALUE_TRADED"),
    watermark: t("CARD_WATERMARK"),
  };
  // Uppercased too: SectionLabel/ItemTile apply text-transform, and a glyph Google was
  // never asked for renders as tofu. Deduped and sorted so repeat exports share a cache key.
  const variableText =
    Object.values(labels).join("") +
    profile.robloxDisplayName +
    profile.robloxUsername +
    tiles.map((item) => item.type + item.displayName).join("");
  const glyphText = [
    ...new Set(GLYPH_BASE + variableText + variableText.toUpperCase()),
  ]
    .sort()
    .join("");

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

  const size = { width: CARD_WIDTH, height: cardHeight(rows) };

  return new ImageResponse(
    <Shell>
      <Header
        avatarSrc={avatarSrc}
        coinSrc={coinSrc}
        profile={profile}
        valueLabel={labels.inventoryValue}
      />
      <Stats
        coinSrc={coinSrc}
        itemsLabel={labels.items}
        profile={profile}
        tradesLabel={labels.trades}
        valueTradedLabel={labels.valueTraded}
      />
      <InventoryGrid
        coinSrc={coinSrc}
        fallbackItemSrc={fallbackItemSrc}
        hiddenCount={hiddenCount}
        tileSrcs={tileSrcs}
        tiles={tiles}
      />
      <Brand label={labels.watermark} logoSrc={logoSrc} />
    </Shell>,
    {
      ...size,
      ...(fonts.length && { fonts }),
      headers: PRIVATE_HEADERS,
    },
  );
}
