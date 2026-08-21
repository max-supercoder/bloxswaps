import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import { env } from "@cms/env.mts";
import { cookies } from "next/headers";

/**
 * The auth seam. This is the only file in the CMS that knows BloxSwaps exists — it trades the
 * existing session cookie for a CMS session so the app can be built and used before Cognito is
 * stood up. Replacing it means rewriting `getSession` and deleting the `@bloxswaps/common`
 * dependency; nothing else in the app reads a cookie or names a provider.
 */

/// The CMS's own roles, deliberately not BloxSwaps' `Role` enum: identity moves to Cognito, and
/// EDITOR has no meaning outside content work.
export type CmsRole = "ADMIN" | "EDITOR";

export interface CmsSession {
  /// Opaque id from whichever provider is in front. Stored on revisions as a plain column.
  userId: string;
  name: string;
  role: CmsRole;
}

interface BloxswapsSession {
  id: string;
  robloxDisplayName: string | null;
  robloxUsername: string;
  role: string;
}

/// Returns null when there is no usable session — not signed in, expired, or signed in without
/// content access. Callers redirect; a missing session is an ordinary outcome, not a failure.
export async function getSession(): Promise<CmsSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie?.value) return null;

  const response = await fetch(`${env.BLOXSWAPS_API_BASE_URI}/auth/session`, {
    headers: { cookie: `${SESSION_COOKIE_NAME}=${sessionCookie.value}` },
    cache: "no-store",
  });
  if (!response.ok) return null;

  const { data } = (await response.json()) as { data: BloxswapsSession };

  // Until Cognito carries its own groups, only a BloxSwaps ADMIN gets in. EDITOR exists in the
  // type because the app grants on it; nothing issues it yet.
  if (data.role !== "ADMIN") return null;

  return {
    userId: data.id,
    name: data.robloxDisplayName ?? data.robloxUsername,
    role: "ADMIN",
  };
}
