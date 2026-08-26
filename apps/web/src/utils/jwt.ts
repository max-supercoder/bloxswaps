import type { JwtPayload } from "@bloxswaps/common";
import type { AccessTokenResponseDto } from "@bloxswaps/dto";
import type { AuthUser } from "../@types/auth";

/**
 * A JWT is signed, not encrypted, so the payload is plain base64url. Nothing read here is trusted
 * for authorisation — the API re-verifies every request.
 */
export function decodeAccessToken(
  accessToken: AccessTokenResponseDto["accessToken"],
): AuthUser {
  const payloadSegment = accessToken.split(".")[1];
  if (!payloadSegment) throw new Error("Access token has no payload segment");

  // atob yields one char per byte, so a multi-byte name like "Ëmïlÿ" arrives mangled unless the
  // bytes are decoded as UTF-8 — Roblox display names are routinely non-ASCII
  const binary = atob(payloadSegment.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  // JSON.parse hands back anything, so check the two claims that gate behaviour rather than
  // trusting the annotation — a roles claim that is a string would satisfy a `.length` guard
  const payload: Partial<JwtPayload> = JSON.parse(
    new TextDecoder().decode(bytes),
  );
  if (typeof payload?.sub !== "string")
    throw new Error("Access token names no user");
  if (!Array.isArray(payload.roles))
    throw new Error("Access token carries no role list");

  return {
    id: payload.sub,
    robloxUserId: payload.robloxUserId,
    robloxUsername: payload.robloxUsername,
    robloxDisplayName: payload.robloxDisplayName,
    avatarUrl: payload.avatarUrl,
    roles: payload.roles,
  };
}
