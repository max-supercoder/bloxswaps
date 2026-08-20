import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { fetchWithRetry } from "@web/src/utils/roblox";
import { type NextRequest, NextResponse } from "next/server";

const SEARCH_LIMIT = 10;

interface RobloxSearchResultItem {
  id: number;
  name: string;
  displayName: string;
}

interface RobloxAvatarItem {
  targetId: number;
  imageUrl?: string;
}

export async function GET(
  request: NextRequest,
): Promise<NextResponse<AdminSearchResultRobloxUser[] | { error: string }>> {
  try {
    const keyword = request.nextUrl.searchParams.get("keyword")?.trim();

    if (!keyword || keyword.length < 2) {
      return NextResponse.json(
        { error: "keyword must be at least 2 characters" },
        { status: 400 },
      );
    }

    const searchResponse = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/search?keyword=${encodeURIComponent(keyword)}&limit=${SEARCH_LIMIT}`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "users.roblox.com",
          "x-country": "ca",
        },
      },
    );

    if (!searchResponse.ok) {
      return NextResponse.json(
        { error: "Failed to search users from Roblox API" },
        { status: searchResponse.status },
      );
    }

    const { data } = (await searchResponse.json()) as {
      data?: RobloxSearchResultItem[];
    };

    if (!data?.length) {
      return NextResponse.json([], {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
        },
      });
    }

    const userIds = data.map((u) => u.id).join(",");

    const avatarResponse = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${userIds}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
      },
    );

    const avatarsById = new Map<number, string>();
    if (avatarResponse.ok) {
      const { data: avatarData } = (await avatarResponse.json()) as {
        data?: RobloxAvatarItem[];
      };
      for (const entry of avatarData ?? []) {
        if (entry.imageUrl) avatarsById.set(entry.targetId, entry.imageUrl);
      }
    }

    const results: AdminSearchResultRobloxUser[] = data.map((user) => ({
      robloxUserId: user.id.toString(),
      username: user.name,
      displayName: user.displayName || user.name,
      avatarUrl: avatarsById.get(user.id) ?? "",
    }));

    return NextResponse.json(results, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    console.error("Error searching Roblox users:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
