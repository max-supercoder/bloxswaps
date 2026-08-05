// hostnameValidator.ts

/**
 * Validates if the provided hostname is allowed to be proxied.
 * This function prevents the server from being misused as an open proxy.
 * @param hostname - The hostname to validate.
 * @returns Boolean indicating if the hostname is valid.
 */
export function isValidHostname(hostname: string): boolean {
  const allowedHostnames = [
    "apis.roblox.com",
    "api.roblox.com",
    "economy.roblox.com",
    "auth.roblox.com",
    "avatar.roblox.com",
    "thumbnails.roblox.com",
    "presence.roblox.com",
    "groups.roblox.com",
    "games.roblox.com",
    "gamejoin.roblox.com",
    "catalog.roblox.com",
    "inventory.roblox.com",
    "friends.roblox.com",
    "chat.roblox.com",
    "notifications.roblox.com",
    "accountsettings.roblox.com",
    "develop.roblox.com",
    "trades.roblox.com",
    "badges.roblox.com",
    "assetdelivery.roblox.com",
    "privatemessages.roblox.com",
    "users.roblox.com",
    "locale.roblox.com",
    "metrics.roblox.com",
    "search.roblox.com",
    "realtime.roblox.com",
    "realtime-signalr.roblox.com",
    "accountinformation.roblox.com",
    "billing.roblox.com",
    "clientsettings.roblox.com",
    "contacts.roblox.com",
    "followings.roblox.com",
    "share.roblox.com",
    "textfilter.roblox.com",
    "translations.roblox.com",
    "voice.roblox.com",
    "apis.rbxcdn.com",
    "arkoselabs.roblox.com",
  ];

  const normalizedHostname = hostname.toLowerCase();

  return allowedHostnames.includes(normalizedHostname);
}
