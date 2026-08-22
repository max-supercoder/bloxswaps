import { readFile } from "node:fs/promises";
import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import type {
  InventoryItemDetailsResponseDto,
  OwnProfileResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import { fetchWithRetry } from "@web/src/utils/roblox";
import { FETCH_TIMEOUT_MS, IMAGE_REVALIDATE } from "./constants";

export type ImageSrc = string | null;

// Fixed locale so the rendered image is deterministic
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

// rbxcdn blocks server-side fetches and Satori can't decode WebP, so proxy via weserv
function proxiedImageUrl(
  url: NonNullable<
    | UserProfileResponseDto["avatarUrl"]
    | InventoryItemDetailsResponseDto["image"]
  >,
) {
  const stripped = url.replace(/^https?:\/\//, "");
  return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&output=png&w=256&we`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Upstream may answer with an error envelope, so narrow before reading nested fields
function thumbnailImageUrl(body: unknown): UserProfileResponseDto["avatarUrl"] {
  if (!isRecord(body) || !Array.isArray(body.data)) return null;

  const [thumbnail] = body.data;
  if (!isRecord(thumbnail) || typeof thumbnail.imageUrl !== "string") {
    return null;
  }
  return thumbnail.imageUrl;
}

// A null or non-object entry throws the moment the grid sorts by sellPrice or reads a tile
// field, so each one is narrowed before the payload is handed to the card
function isInventoryItem(
  value: unknown,
): value is InventoryItemDetailsResponseDto {
  return (
    isRecord(value) &&
    typeof value.displayName === "string" &&
    typeof value.rarity === "string" &&
    typeof value.type === "string" &&
    (value.currentPrices === undefined ||
      value.currentPrices === null ||
      isRecord(value.currentPrices))
  );
}

// Only the fields the card would crash on are checked — the rest render as-is
function isProfileResponse(
  body: unknown,
): body is ApiResponse<OwnProfileResponseDto> {
  if (!isRecord(body) || !isRecord(body.data)) return false;

  return (
    typeof body.data.robloxUsername === "string" &&
    Array.isArray(body.data.inventory) &&
    body.data.inventory.every(isInventoryItem)
  );
}

function parseProfileResponse(body: unknown): OwnProfileResponseDto {
  if (!isProfileResponse(body)) {
    throw new Error("Profile response was malformed");
  }

  return body.data;
}

// Bundled PNGs never change, so read and encode each one once per process
const assetDataUris = new Map<string, Promise<string>>();

export function readAssetDataUri(url: URL) {
  const cached = assetDataUris.get(url.href);
  if (cached) return cached;

  const pending = readFile(url).then(
    (buffer) => `data:image/png;base64,${buffer.toString("base64")}`,
  );
  assetDataUris.set(url.href, pending);
  return pending;
}

export async function loadRemoteImage(
  url:
    | UserProfileResponseDto["avatarUrl"]
    | InventoryItemDetailsResponseDto["image"],
): Promise<ImageSrc> {
  if (!url) return null;
  try {
    const res = await fetch(proxiedImageUrl(url), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: IMAGE_REVALIDATE },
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

// avatarUrl is often null, so fall back to the thumbnail proxy useRobloxAvatar uses
export async function loadAvatar(
  avatarUrl: UserProfileResponseDto["avatarUrl"],
  robloxUserId: UserProfileResponseDto["robloxUserId"],
): Promise<ImageSrc> {
  const stored = await loadRemoteImage(avatarUrl);
  if (stored) return stored;

  try {
    const res = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${robloxUserId}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        next: { revalidate: IMAGE_REVALIDATE },
      },
    );
    if (!res.ok) return null;

    return loadRemoteImage(thumbnailImageUrl(await res.json()));
  } catch {
    return null;
  }
}

// Replays the caller's session: /users/:id would 403 on a private profile the owner owns
/** Null only when the API says the session is not authenticated; anything else throws. */
export async function getOwnProfile(
  sessionId: string,
): Promise<OwnProfileResponseDto | null> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/account/profile`, {
    headers: { cookie: `${SESSION_COOKIE_NAME}=${sessionId}` },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Profile request failed with ${res.status}`);

  return parseProfileResponse(await res.json());
}
