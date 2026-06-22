import { env } from "@web/env.mts";
import { ROBLOX_HEADSHOT_SIZE } from "@web/src/app/api/roblox/constants";
import { fetchWithRetry } from "@web/src/utils/roblox";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Proxy API to fetch Roblox avatar images without CORS issues
 * @param request The incoming request
 * @param params The route parameters with the userId
 * @returns The image URL from Roblox
 */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ userId: string }> },
) {
  const params = await props.params;
  try {
    const { userId } = params;

    const response = await fetchWithRetry(
      `${env.ROBLOX_PROXY_URL}/v1/users/avatar-headshot?userIds=${userId}&size=${ROBLOX_HEADSHOT_SIZE}&format=Png&isCircular=false`,
      {
        headers: {
          Accept: "application/json",
          proxykey: env.ROBLOX_PROXY_KEY,
          hostname: "thumbnails.roblox.com",
          "x-country": "ca",
        },
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch from Roblox API" },
        { status: response.status },
      );
    }

    const data = await response.json();

    if (data.data && data.data.length > 0) {
      return NextResponse.json(
        { imageUrl: data.data[0].imageUrl },
        {
          headers: {
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=59",
          },
        },
      );
    } else {
      return NextResponse.json(
        { imageUrl: "" },
        {
          headers: {
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=59",
          },
        },
      );
    }
  } catch (error) {
    console.error("Error proxying Roblox avatar:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
