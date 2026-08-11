// Roblox API hostnames — sent as the `hostname` header so the proxy knows the upstream.
export const USERS_HOST = "users.roblox.com";
export const FRIENDS_HOST = "friends.roblox.com";
export const APIS_HOST = "apis.roblox.com";
export const AUTH_HOST = "auth.roblox.com";
export const GAMES_HOST = "games.roblox.com";
export const GAMEJOIN_HOST = "gamejoin.roblox.com";
export const THUMBNAILS_HOST = "thumbnails.roblox.com";
export const PRESENCE_HOST = "presence.roblox.com";
export const SIGNALR_HOST = "realtime-signalr.roblox.com";

export const SIGNALR_HUB_URL = "https://realtime-signalr.roblox.com/userhub";

// Page size for the cursor-paginated blocked-users list.
export const BLOCKED_USERS_PAGE_SIZE = 50;

// Roblox rejects thumbnail requests with too many ids in one call.
export const THUMBNAIL_BATCH_SIZE = 15;

// Roblox rejects presence requests with more than 50 user ids ("Too many User Ids").
export const PRESENCE_BATCH_SIZE = 15;

export const HEADSHOT_SIZE = "180x180";
export const ASSET_THUMBNAIL_SIZE = "250x250";

// Cipher list shuffled per-connection to vary the TLS fingerprint and avoid WS blocking.
export const TLS_CIPHERS = [
  "ECDHE-ECDSA-AES256-GCM-SHA384",
  "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-CHACHA20-POLY1305",
  "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-ECDSA-AES128-GCM-SHA256",
  "ECDHE-RSA-AES128-GCM-SHA256",
];

// SignalR notification hub message that carries an incoming friend request.
export const FRIENDSHIP_NOTIFICATION_NAME = "FriendshipNotifications";
export const FRIENDSHIP_NOTIFICATION_TYPE = "FriendshipRequested";

// Cap on a 429 backoff (seconds) so a malformed x-ratelimit-reset can't stall a caller indefinitely.
export const MAX_RATE_LIMIT_RESET_SECONDS = 300;

// Requests read per poll of /v1/my/friends/requests. Roblox only accepts its own page sizes here
// (10, 18, 25, 50, 100) - 50 covers a socket outage without a second round trip.
export const FRIEND_REQUEST_PAGE_SIZE = 50;
