import { isImpersonatingOfficial } from "@bloxswaps/common";
import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import { fetchWithRetry } from "@web/src/utils/roblox";
import { type NextRequest, NextResponse } from "next/server";

export interface RobloxIdentityResponse {
  username: string;
  displayName: string;
  userId: string;
  avatarUrl: string;
  isImpersonator: boolean;
}

/**
 * Proxy API to fetch Roblox user identity information without CORS issues
 * @param request The incoming request with either username or userId query parameter
 * @returns User identity information including username, display name, user ID, and avatar URL
 */
export async function GET(
  request: NextRequest,
): Promise<NextResponse<RobloxIdentityResponse | { error: string }>> {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get("username");
    const userId = searchParams.get("userId");

    if (!username && !userId) {
      return NextResponse.json(
        { error: "Either username or userId is required" },
        { status: 400 },
      );
    }

    let userData: {
      id: number;
      name: string;
      displayName: string;
    } | null = null;

    if (username) {
      // Get user data by username
      const userResponse = await fetchWithRetry(
        `${env.ROBLOX_PROXY_URL}/v1/usernames/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            proxykey: env.ROBLOX_PROXY_KEY,
            hostname: "users.roblox.com",
            "x-country": "ca",
          },
          body: JSON.stringify({
            usernames: [username],
            excludeBannedUsers: false,
          }),
        },
      );

      if (!userResponse.ok) {
        return NextResponse.json(
          { error: "Failed to fetch user from Roblox API" },
          { status: userResponse.status },
        );
      }

      const responseData = await userResponse.json();

      if (!responseData.data || responseData.data.length === 0) {
        return NextResponse.json(
          {
            username,
            displayName: username,
            userId: "",
            avatarUrl: "",
            isImpersonator: false,
          },
          {
            headers: {
              "Cache-Control":
                "public, s-maxage=3600, stale-while-revalidate=59",
            },
          },
        );
      }

      userData = responseData.data[0];
    } else if (userId) {
      // Get user data by ID
      const userResponse = await fetchWithRetry(
        `${env.ROBLOX_PROXY_URL}/v1/users/${userId}`,
        {
          headers: {
            Accept: "application/json",
            proxykey: env.ROBLOX_PROXY_KEY,
            hostname: "users.roblox.com",
            "x-country": "ca",
          },
        },
      );

      if (!userResponse.ok) {
        return NextResponse.json(
          { error: "Failed to fetch user from Roblox API" },
          { status: userResponse.status },
        );
      }

      userData = await userResponse.json();
    }

    const resolvedUserId = userId || userData?.id.toString();
    const resolvedUsername = username || userData?.name;
    const displayName = userData?.displayName || userData?.name;

    const avatarResponse = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${resolvedUserId}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
      },
    );

    let avatarUrl = "";
    if (avatarResponse.ok) {
      const avatarData = await avatarResponse.json();
      avatarUrl = avatarData.data?.[0]?.imageUrl || "";
    }

    if (!resolvedUsername || !resolvedUserId || !displayName) {
      return NextResponse.json(
        { error: "Failed to fetch user from Roblox API" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        username: resolvedUsername,
        displayName: displayName,
        userId: resolvedUserId,
        avatarUrl,
        isImpersonator: isImpersonatingOfficial(resolvedUsername, displayName),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=59",
        },
      },
    );
  } catch (error) {
    console.error("Error proxying Roblox identity:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
