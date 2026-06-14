import { env } from "@web/env.mts";
import { fetchWithRetry } from "@web/src/utils/roblox";
import { type NextRequest, NextResponse } from "next/server";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=59",
};

/**
 * Batch proxy to fetch many Roblox avatar headshots in a single request.
 * @param request The incoming request with a comma-separated `userIds` query param
 * @returns A map of userId -> imageUrl
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("userIds");
  // Roblox 400s the whole batch if any id is malformed, so keep only numeric ids
  const userIds = (raw ?? "").split(",").filter((id) => /^\d+$/.test(id));
  if (!userIds.length) return NextResponse.json({ avatars: {} });

  try {
    const response = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${userIds.join(",")}&size=150x150&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
      },
    );

    // Degrade gracefully — a failed lookup shouldn't break the calling UI
    if (!response.ok) {
      return NextResponse.json({ avatars: {} }, { headers: CACHE_HEADERS });
    }

    const data = await response.json();
    const avatars: Record<string, string> = {};
    for (const entry of data.data ?? []) {
      avatars[String(entry.targetId)] = entry.imageUrl ?? "";
    }

    return NextResponse.json({ avatars }, { headers: CACHE_HEADERS });
  } catch (error) {
    console.error("Error proxying Roblox avatars:", error);
    return NextResponse.json({ avatars: {} });
  }
}
