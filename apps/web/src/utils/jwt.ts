import type { JwtPayload } from "@bloxswaps/common";
import type { AuthUser } from "../@types/auth";

/**
 * Read the user out of an access token. A JWT is signed, not encrypted, so the payload is plain
 * base64url - the signature is the API's business, and nothing here is trusted for authorisation.
 * Returns null for anything unparseable rather than throwing, so a malformed token logs the user
 * out instead of breaking the render.
 */
export function decodeAccessToken(accessToken: string): AuthUser | null {
  const payloadSegment = accessToken.split(".")[1];
  if (!payloadSegment) return null;

  try {
    // atob yields one char per byte, so a multi-byte name like "Ëmïlÿ" arrives mangled unless the
    // bytes are decoded as UTF-8 - Roblox display names are routinely non-ASCII
    const binary = atob(payloadSegment.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const payload: JwtPayload = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload.sub) return null;

    return {
      id: payload.sub,
      robloxUserId: payload.robloxUserId,
      robloxUsername: payload.robloxUsername,
      robloxDisplayName: payload.robloxDisplayName,
      avatarUrl: payload.avatarUrl,
      roles: payload.roles,
    };
  } catch {
    return null;
  }
}
