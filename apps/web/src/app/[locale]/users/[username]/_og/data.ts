import { readFile } from "node:fs/promises";
import type {
  InventoryItemDetailsResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import { FETCH_TIMEOUT_MS, REVALIDATE } from "./constants";

export type ImageSrc = string | null;

// Full value with thousands separators + 2 decimals (e.g. 26,183.37). Decimals arrive
// over the wire as strings; the fixed locale keeps the rendered image deterministic.
export function formatValue(
  value: UserProfileResponseDto["totalInventoryValue"],
) {
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function sellPrice(item: InventoryItemDetailsResponseDto) {
  return Number(item.currentPrices?.sellPrice ?? 0);
}

// rbxcdn resets direct server-side connections (bot filtering) and Satori can't decode
// WebP, so route every remote image through the weserv CDN: it fetches the origin and
// returns a resized, Satori-friendly PNG.
function proxiedImageUrl(url: string) {
  const stripped = url.replace(/^https?:\/\//, "");
  return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&output=png&w=256&we`;
}

export function timeout() {
  return AbortSignal.timeout(FETCH_TIMEOUT_MS);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Upstream bodies aren't guaranteed to be the shape we asked for (error envelopes, proxy
// pages), so narrow before reading nested fields — a bad body falls back, never throws.
function thumbnailImageUrl(body: unknown): UserProfileResponseDto["avatarUrl"] {
  if (!isRecord(body) || !Array.isArray(body.data)) return null;

  const [thumbnail] = body.data;
  if (!isRecord(thumbnail) || typeof thumbnail.imageUrl !== "string") {
    return null;
  }
  return thumbnail.imageUrl;
}

// Only the fields the card would crash on are checked — the rest render as-is
function isProfileResponse(
  body: unknown,
): body is ApiResponse<UserProfileResponseDto> {
  if (!isRecord(body) || !isRecord(body.data)) return false;

  return (
    typeof body.data.robloxUsername === "string" &&
    Array.isArray(body.data.inventory)
  );
}

export async function readAssetDataUri(url: URL) {
  const buffer = await readFile(url);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

export async function loadRemoteImage(
  url:
    | UserProfileResponseDto["avatarUrl"]
    | InventoryItemDetailsResponseDto["image"],
): Promise<ImageSrc> {
  if (!url) return null;
  try {
    const res = await fetch(proxiedImageUrl(url), {
      signal: timeout(),
      next: { revalidate: REVALIDATE },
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
export async function loadAvatar(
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
        next: { revalidate: REVALIDATE },
      },
    );
    if (!res.ok) return null;

    return loadRemoteImage(thumbnailImageUrl(await res.json()));
  } catch {
    return null;
  }
}

export async function getProfile(
  username: UserProfileResponseDto["robloxUsername"],
): Promise<UserProfileResponseDto | null> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/users/${encodeURIComponent(username)}`,
      { signal: timeout(), next: { revalidate: REVALIDATE } },
    );
    if (!res.ok) return null;

    const body: unknown = await res.json();
    if (!isProfileResponse(body)) return null;

    return body.data;
  } catch {
    return null;
  }
}
