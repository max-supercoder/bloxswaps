import { readFile } from "node:fs/promises";
import type {
  InventoryItemDetailsResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import { abbreviatePrice } from "@web/src/lib/utils";
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "BloxSwaps user inventory";

// Re-fetch the profile snapshot at most every 5 minutes when a scraper hits the image
export const revalidate = 300;

const BG = "#06080D";
const CARD_BG = "rgba(255,255,255,0.03)";
const CARD_BORDER = "rgba(255,255,255,0.06)";
const MUTED = "rgba(255,255,255,0.4)";

// 8-per-row grid tuned to fit two rows inside the 1200×630 canvas
const MAX_TILES = 16;
const TILE_W = 128;
const TILE_H = 132;
const GRID_GAP = 8;

// Keeps a slow upstream (profile, fonts, images) from stalling the scraper past its own timeout
const FETCH_TIMEOUT_MS = 6000;

// Printable ASCII, so every label/number/punctuation glyph is always in the font subset
const GLYPH_BASE =
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";

// Brand assets are read off disk (not self-fetched over HTTP) so deployment protection
// or CDN quirks can't break them. Literal new URL()s are traced + bundled by Next.
const LOGO_ASSET = new URL(
  "../../../../../public/images/logo.png",
  import.meta.url,
);
const COIN_ASSET = new URL(
  "../../../../../public/images/coin.png",
  import.meta.url,
);
const FALLBACK_ITEM_ASSET = new URL(
  "../../../../../public/images/fallbackItemImage.png",
  import.meta.url,
);
const OG_FALLBACK_ASSET = new URL(
  "../../../../../public/images/og.jpg",
  import.meta.url,
);

interface PageProps {
  params: Promise<{ username: string }>;
}

type ImageSrc = string | null;

/* -------------------------------------------------------------------------- */
/*                                    Data                                     */
/* -------------------------------------------------------------------------- */

// Full value with thousands separators + 2 decimals (e.g. 26,183.37). Decimals arrive
// over the wire as strings; the fixed locale keeps the rendered image deterministic.
function formatValue(value: UserProfileResponseDto["totalInventoryValue"]) {
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function sellPrice(item: InventoryItemDetailsResponseDto) {
  return Number(item.currentPrices?.sellPrice ?? 0);
}

// rbxcdn resets direct server-side connections (bot filtering) and Satori can't decode
// WebP, so route every remote image through the weserv CDN: it fetches the origin and
// returns a resized, Satori-friendly PNG.
function proxiedImageUrl(url: string) {
  const stripped = url.replace(/^https?:\/\//, "");
  return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&output=png&w=256&we`;
}

function timeout() {
  return AbortSignal.timeout(FETCH_TIMEOUT_MS);
}

async function readAssetDataUri(url: URL) {
  const buffer = await readFile(url);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

type FontWeight = 400 | 600 | 700;

interface SatoriFont {
  name: string;
  data: ArrayBuffer;
  weight: FontWeight;
  style: "normal";
}

// The site renders in Rubik (next/font) but Satori needs the raw font file, so fetch a
// TTF subset from Google Fonts. Sending no modern User-Agent makes Google serve TTF/OTF
// rather than WOFF2, which Satori can't parse.
async function loadGoogleFont(
  weight: FontWeight,
  text: string,
): Promise<SatoriFont | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Rubik:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(cssUrl, { signal: timeout() })).text();
    const src = css.match(
      /src:\s*url\((https:\/\/[^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/,
    )?.[1];
    if (!src) return null;

    const res = await fetch(src, { signal: timeout() });
    if (!res.ok) return null;

    return {
      name: "Rubik",
      data: await res.arrayBuffer(),
      weight,
      style: "normal",
    };
  } catch {
    return null;
  }
}

async function loadRubikFonts(text: string) {
  const weights: FontWeight[] = [400, 600, 700];
  const fonts = await Promise.all(
    weights.map((weight) => loadGoogleFont(weight, text)),
  );
  return fonts.filter((font) => font !== null);
}

async function loadRemoteImage(
  url:
    | UserProfileResponseDto["avatarUrl"]
    | InventoryItemDetailsResponseDto["image"],
): Promise<ImageSrc> {
  if (!url) return null;
  try {
    const res = await fetch(proxiedImageUrl(url), {
      signal: timeout(),
      next: { revalidate },
    });
    if (!res.ok) return null;

    // weserv returns image/png; a JSON error body means the origin image was missing
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

// The stored avatarUrl is often null (seed data especially), so fall back to the same
// Roblox thumbnail proxy the profile page reaches through useRobloxAvatar.
async function loadAvatar(
  avatarUrl: UserProfileResponseDto["avatarUrl"],
  robloxUserId: UserProfileResponseDto["robloxUserId"],
): Promise<ImageSrc> {
  const stored = await loadRemoteImage(avatarUrl);
  if (stored) return stored;

  try {
    const res = await fetch(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${robloxUserId}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
        signal: timeout(),
        next: { revalidate },
      },
    );
    if (!res.ok) return null;

    const data = await res.json();
    return loadRemoteImage(data?.data?.[0]?.imageUrl ?? null);
  } catch {
    return null;
  }
}

async function getProfile(
  username: UserProfileResponseDto["robloxUsername"],
): Promise<UserProfileResponseDto | null> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/users/${encodeURIComponent(username)}`,
      { signal: timeout(), next: { revalidate } },
    );
    if (!res.ok) return null;

    const body: ApiResponse<UserProfileResponseDto> = await res.json();
    return body.data;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Components                                 */
/* -------------------------------------------------------------------------- */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: 44,
        background: BG,
        color: "#fff",
        fontFamily: "Rubik, sans-serif",
      }}
    >
      {children}
    </div>
  );
}

function CoinValue({
  coinSrc,
  value,
  size: fontSize,
}: {
  coinSrc: string;
  value: string;
  size: number;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <img src={coinSrc} width={fontSize} height={fontSize} alt="coin" />
      <span style={{ fontSize, fontWeight: 700 }}>{value}</span>
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <span
      style={{
        fontSize: 15,
        color: MUTED,
        textTransform: "uppercase",
        letterSpacing: 1.5,
      }}
    >
      {children}
    </span>
  );
}

function Avatar({
  src,
  name,
}: {
  src: ImageSrc;
  name: UserProfileResponseDto["robloxDisplayName"];
}) {
  const frame = {
    width: 76,
    height: 76,
    borderRadius: 16,
    border: "2px solid rgba(255,255,255,0.1)",
  };

  if (src) {
    return <img src={src} width={76} height={76} alt="avatar" style={frame} />;
  }

  return (
    <div
      style={{
        ...frame,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255,255,255,0.06)",
        fontSize: 36,
        fontWeight: 700,
      }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function Header({
  profile,
  avatarSrc,
  coinSrc,
}: {
  profile: UserProfileResponseDto;
  avatarSrc: ImageSrc;
  coinSrc: string;
}) {
  const name = profile.robloxDisplayName || profile.robloxUsername;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Avatar src={avatarSrc} name={name} />
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span
            style={{
              fontSize: 40,
              fontWeight: 700,
              letterSpacing: -0.5,
              maxWidth: 560,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </span>
          <span style={{ fontSize: 22, color: MUTED }}>
            @{profile.robloxUsername}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 4,
        }}
      >
        <SectionLabel>Inventory Value</SectionLabel>
        <CoinValue
          coinSrc={coinSrc}
          value={formatValue(profile.totalInventoryValue)}
          size={44}
        />
      </div>
    </div>
  );
}

function StatCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        flex: 1,
        padding: "16px 22px",
        borderRadius: 16,
        background: CARD_BG,
        border: `1px solid ${CARD_BORDER}`,
      }}
    >
      <SectionLabel>{label}</SectionLabel>
      {children}
    </div>
  );
}

function Stats({
  profile,
  coinSrc,
}: {
  profile: UserProfileResponseDto;
  coinSrc: string;
}) {
  return (
    <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
      <StatCard label="Completed Trades">
        <span style={{ fontSize: 26, fontWeight: 700 }}>
          {profile.totalCompletedTrades}
        </span>
      </StatCard>
      <StatCard label="Value Traded">
        <CoinValue
          coinSrc={coinSrc}
          value={formatValue(profile.totalValueTraded)}
          size={26}
        />
      </StatCard>
    </div>
  );
}

function ItemTile({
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

function InventoryGrid({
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

function Brand({ logoSrc }: { logoSrc: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 16,
        paddingTop: 16,
        borderTop: `1px solid ${CARD_BORDER}`,
      }}
    >
      <img src={logoSrc} width={30} height={30} alt="logo" />
      <span
        style={{
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: 0.5,
          color: "rgba(255,255,255,0.7)",
        }}
      >
        bloxswaps.com
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Route                                    */
/* -------------------------------------------------------------------------- */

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
