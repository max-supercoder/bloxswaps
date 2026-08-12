import {
  APIS_HOST,
  ASSET_THUMBNAIL_SIZE,
  BLOCKED_USERS_PAGE_SIZE,
  FRIEND_REQUEST_PAGE_SIZE,
  FRIENDS_HOST,
  GAMEJOIN_HOST,
  GAMES_HOST,
  HEADSHOT_SIZE,
  PRESENCE_BATCH_SIZE,
  PRESENCE_HOST,
  THUMBNAIL_BATCH_SIZE,
  THUMBNAILS_HOST,
  USERS_HOST,
} from "./constants";
import { RobloxApiError } from "./errors";
import type { RequestContext } from "./http";
import { request } from "./http";
import { FriendRequestListener } from "./notifications";
import type {
  AuthenticatedUser,
  Friend,
  FriendStatus,
  JoinProbe,
  PendingFriendRequest,
  PrivateServer,
  RobloxClientConfig,
  UserInfo,
  UserPresence,
  VipServer,
} from "./types";

interface ListEnvelope<T> {
  data?: T[];
}

interface FriendRequestsPage {
  data?: PendingFriendRequest[];
  nextPageCursor?: string | null;
}

interface BlockedUsersPage {
  blockedUserIds?: number[];
  cursor?: string | null;
}

interface BlockedUsersResponse extends BlockedUsersPage {
  data?: BlockedUsersPage;
}

interface ThumbnailEntry {
  targetId: number;
  imageUrl: string;
  state: string;
}

// A private asset answers "Completed" with a placeholder, so only the URL says the art is missing
const PLACEHOLDER_THUMBNAIL_MARKERS = [
  "PrivateImage",
  "8bdcd57878e4ba66da6fad1b4c3b94f3",
];

export const isPlaceholderThumbnail = (
  imageUrl: string | null | undefined,
): boolean =>
  Boolean(
    imageUrl &&
      PLACEHOLDER_THUMBNAIL_MARKERS.some((marker) => imageUrl.includes(marker)),
  );

export class RobloxClient {
  private readonly ctx: RequestContext;

  constructor(config: RobloxClientConfig) {
    this.ctx = {
      proxyUrl: config.proxyUrl,
      proxyKey: config.proxyKey,
      csrfCache: new Map(),
    };
  }

  async getAuthenticatedUser(cookie: string): Promise<AuthenticatedUser> {
    const { data } = await request<AuthenticatedUser>(this.ctx, {
      host: USERS_HOST,
      path: "/v1/users/authenticated",
      method: "GET",
      cookie,
      maxRedirects: 0,
    });
    return data;
  }

  /**
   * Ask Roblox to join the bot's place. The challenge is account-level, so this answers whether a
   * captcha is blocking the bot without needing a private server's accessCode, which we never store
   * — the bots enter their own servers through the client deeplink, not this API.
   */
  async probeJoin(cookie: string, placeId: number): Promise<JoinProbe> {
    const read = (
      status: number,
      body: unknown,
      headers: Record<string, unknown>,
    ): JoinProbe => {
      const raw = typeof body === "string" ? body : JSON.stringify(body ?? "");
      const message =
        body && typeof body === "object" && "message" in body
          ? String((body as { message: unknown }).message)
          : null;

      // Matches the captcha poller's rule, which is the one proven against live traffic
      const challenged =
        headers["rblx-challenge-type"] !== undefined ||
        headers["rblx-challenge-id"] !== undefined ||
        raw.includes("unifiedCaptchaId");
      if (challenged) return { state: "captcha", status, message };

      return { state: status === 200 ? "clean" : "failed", status, message };
    };

    try {
      const { status, headers, data } = await request<unknown>(this.ctx, {
        host: GAMEJOIN_HOST,
        path: "/v1/join-game",
        method: "POST",
        cookie,
        needsCsrf: true,
        body: { placeId: Number(placeId), isTeleport: false },
        maxRedirects: 0,
      });
      return read(status, data, headers);
    } catch (error) {
      if (error instanceof RobloxApiError) {
        return read(error.status, error.body, error.headers);
      }
      throw error;
    }
  }

  async getUserInfo(userId: number): Promise<UserInfo> {
    const { data } = await request<UserInfo>(this.ctx, {
      host: USERS_HOST,
      path: `/v1/users/${userId}`,
      method: "GET",
    });
    return data;
  }

  // Public endpoint — no cookie/CSRF needed. Batched because Roblox caps ids per request; run in parallel.
  async getUsersPresence(userIds: number[]): Promise<UserPresence[]> {
    const batches: number[][] = [];
    for (let i = 0; i < userIds.length; i += PRESENCE_BATCH_SIZE)
      batches.push(userIds.slice(i, i + PRESENCE_BATCH_SIZE));

    const responses = await Promise.all(
      batches.map((batch) =>
        request<{ userPresences?: UserPresence[] }>(this.ctx, {
          host: PRESENCE_HOST,
          path: "/v1/presence/users",
          method: "POST",
          body: { userIds: batch },
        }),
      ),
    );
    return responses.flatMap(({ data }) => data.userPresences ?? []);
  }

  async getFriends(userId: number, cookie: string): Promise<Friend[]> {
    const { data } = await request<ListEnvelope<Friend>>(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/users/${userId}/friends`,
      method: "GET",
      cookie,
    });
    return data.data ?? [];
  }

  async removeFriend(userId: number, cookie: string): Promise<void> {
    await request(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/users/${userId}/unfriend`,
      method: "POST",
      cookie,
      needsCsrf: true,
    });
  }

  /**
   * One page of the account's pending received friend requests. The poll beside the notification
   * socket wants only the recent tail and ignores the cursor; the cleanup sweep pages the lot.
   * `/v1/my/friends/requests` bills against a 100-per-60s per-account bucket.
   */
  async getFriendRequests(
    cookie: string,
    cursor = "",
    limit: number = FRIEND_REQUEST_PAGE_SIZE,
  ): Promise<{ requests: PendingFriendRequest[]; nextCursor: string | null }> {
    const { data } = await request<FriendRequestsPage>(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/my/friends/requests?limit=${limit}&cursor=${encodeURIComponent(cursor)}`,
      method: "GET",
      cookie,
    });
    return {
      requests: data.data ?? [],
      nextCursor: data.nextPageCursor ?? null,
    };
  }

  async acceptFriendRequest(userId: number, cookie: string): Promise<void> {
    await request(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/users/${userId}/accept-friend-request`,
      method: "POST",
      cookie,
      needsCsrf: true,
    });
  }

  async declineFriendRequest(userId: number, cookie: string): Promise<void> {
    await request(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/users/${userId}/decline-friend-request`,
      method: "POST",
      cookie,
      needsCsrf: true,
      body: {},
    });
  }

  /**
   * Friendship state between the cookie's own account and each id. Answers "did this user send us a
   * request" in one call, which the paginated request list cannot — its sortOrder is not by sentAt.
   */
  async getFriendStatuses(
    userId: number,
    targetUserIds: number[],
    cookie: string,
  ): Promise<FriendStatus[]> {
    const { data } = await request<ListEnvelope<FriendStatus>>(this.ctx, {
      host: FRIENDS_HOST,
      path: `/v1/users/${userId}/friends/statuses?userIds=${targetUserIds.join(",")}`,
      method: "GET",
      cookie,
    });
    return data.data ?? [];
  }

  watchFriendRequests(cookie: string): FriendRequestListener {
    return new FriendRequestListener({ cookie });
  }

  async getBlockedUserIds(cookie: string): Promise<number[]> {
    const blockedUserIds: number[] = [];
    let cursor: string | null | undefined = "";
    while (typeof cursor === "string") {
      const { data: body } = await request<BlockedUsersResponse>(this.ctx, {
        host: APIS_HOST,
        path: `/user-blocking-api/v1/users/get-blocked-users?cursor=${encodeURIComponent(cursor)}&count=${BLOCKED_USERS_PAGE_SIZE}`,
        method: "GET",
        cookie,
        eventTracker: true,
      });
      const d: BlockedUsersPage = body.data ?? body;
      if (d.blockedUserIds) blockedUserIds.push(...d.blockedUserIds);
      cursor = d.cursor;
    }
    return blockedUserIds;
  }

  async isBlocked(userId: number, cookie: string): Promise<boolean> {
    const { data } = await request<boolean>(this.ctx, {
      host: APIS_HOST,
      path: `/user-blocking-api/v1/users/${userId}/is-blocked`,
      method: "GET",
      cookie,
      eventTracker: true,
    });
    return data === true;
  }

  async block(userId: number, cookie: string): Promise<void> {
    await request(this.ctx, {
      host: APIS_HOST,
      path: `/user-blocking-api/v1/users/${userId}/block-user`,
      method: "POST",
      cookie,
      needsCsrf: true,
      eventTracker: true,
    });
  }

  async unblock(userId: number, cookie: string): Promise<void> {
    await request(this.ctx, {
      host: APIS_HOST,
      path: `/user-blocking-api/v1/users/${userId}/unblock-user`,
      method: "POST",
      cookie,
      needsCsrf: true,
      eventTracker: true,
    });
  }

  async getUserHeadshots(userIds: number[]): Promise<Map<number, string>> {
    return this.fetchThumbnails(
      userIds,
      (batch) =>
        `/v1/users/avatar-headshot?userIds=${batch.join(",")}&size=${HEADSHOT_SIZE}&format=Png`,
    );
  }

  async getAssetThumbnails(assetIds: number[]): Promise<Map<number, string>> {
    return this.fetchThumbnails(
      assetIds,
      (batch) =>
        `/v1/assets?assetIds=${batch.join(",")}&size=${ASSET_THUMBNAIL_SIZE}&format=Webp`,
    );
  }

  async getPrivateServers(
    placeId: number,
    cookie: string,
  ): Promise<PrivateServer[]> {
    const { data } = await request<ListEnvelope<PrivateServer>>(this.ctx, {
      host: GAMES_HOST,
      path: `/v1/games/${placeId}/private-servers?sortOrder=Desc&limit=100`,
      method: "GET",
      cookie,
    });
    return data.data ?? [];
  }

  async resetVipServer(
    vipServerId: number,
    cookie: string,
  ): Promise<VipServer> {
    const path = `/v1/vip-servers/${vipServerId}`;
    await request(this.ctx, {
      host: GAMES_HOST,
      path,
      method: "PATCH",
      cookie,
      needsCsrf: true,
      body: { active: false },
    });
    const { data } = await request<VipServer>(this.ctx, {
      host: GAMES_HOST,
      path,
      method: "PATCH",
      cookie,
      needsCsrf: true,
      body: { active: true, newJoinCode: true },
    });
    return data;
  }

  async getVipServer(vipServerId: number, cookie: string): Promise<VipServer> {
    const { data } = await request<VipServer>(this.ctx, {
      host: GAMES_HOST,
      path: `/v1/vip-servers/${vipServerId}`,
      method: "GET",
      cookie,
    });
    return data;
  }

  private async fetchThumbnails(
    ids: number[],
    buildPath: (batch: number[]) => string,
  ): Promise<Map<number, string>> {
    const result = new Map<number, string>();
    if (ids.length === 0) return result;
    for (let i = 0; i < ids.length; i += THUMBNAIL_BATCH_SIZE) {
      const batch = ids.slice(i, i + THUMBNAIL_BATCH_SIZE);
      const { data } = await request<ListEnvelope<ThumbnailEntry>>(this.ctx, {
        host: THUMBNAILS_HOST,
        path: buildPath(batch),
        method: "GET",
      });
      for (const entry of data.data ?? []) {
        // No entry means the caller keeps whatever image it already stored
        if (entry.state !== "Completed") continue;
        if (isPlaceholderThumbnail(entry.imageUrl)) continue;
        result.set(entry.targetId, entry.imageUrl);
      }
    }
    return result;
  }
}
