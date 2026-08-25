import { env } from "@cms/env";
import type { CmsRole, CmsUser } from "@cms/generated/client";
import { prisma } from "@cms/lib/db";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { headers } from "next/headers";

/**
 * The auth seam. Nobody signs in to the CMS: Cloudflare Access verifies the person at the edge and
 * injects a signed JWT on every request, and this file checks that signature and reads the email.
 *
 * SECURITY: sound only if the origin cannot be reached except through Access. A directly
 * addressable origin lets anyone set the header themselves and walk in. The task runs behind a
 * Cloudflare Tunnel with no inbound rule at all, which is what makes it safe. See README.md.
 */

export interface CmsSession {
  userId: CmsUser["id"];
  name: CmsUser["name"];
  email: CmsUser["email"];
  role: CmsRole;
}

/// Access puts the identity in `email`.
interface IdentityClaims {
  email?: string;
  name?: string;
}

/// Built once and cached: it fetches Access's signing keys and re-fetches them on rotation, so
/// constructing it per request would mean an outbound call per request.
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

const keySet = (jwksUrl: string) => {
  jwks ??= createRemoteJWKSet(new URL(jwksUrl));

  return jwks;
};

/**
 * Returns null when the request carries no usable identity. Callers render a "no access" page —
 * a missing identity is an ordinary outcome, since Access is what turns people away.
 *
 * A *misconfigured* deployment is not that, and throws: treating it as "signed out" would quietly
 * turn the CMS into a locked door with no explanation.
 */
export async function getSession(): Promise<CmsSession | null> {
  const identity = await verifyIdentity();
  if (!identity?.email) return null;

  // Created on first sign-in: whoever Access lets through gets an account, at the lowest role.
  // Granting ADMIN is a separate, deliberate act — see scripts/set-role.mjs.
  const user = await prisma.cmsUser.upsert({
    where: { email: identity.email },
    create: {
      email: identity.email,
      name: identity.name ?? identity.email.split("@")[0] ?? identity.email,
    },
    update: {},
  });

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function verifyIdentity(): Promise<IdentityClaims | null> {
  const headerList = await headers();

  // Development has no proxy in front of it, so there is no token to verify. Guarded on NODE_ENV
  // as well as on the variable being set, so a stray value in a deployed environment cannot
  // become a way in.
  if (process.env.NODE_ENV !== "production" && env.AUTH_DEV_EMAIL)
    return { email: env.AUTH_DEV_EMAIL, name: env.AUTH_DEV_NAME };

  // Checked before the header rather than after it: with nothing to verify against, every request
  // falls through to the "no access" page, which looks like a locked door but is an unconfigured
  // app. A dev server legitimately has neither, and (admin)/layout.tsx explains that case.
  if (process.env.NODE_ENV === "production") {
    if (!env.AUTH_JWKS_URL)
      throw new Error("AUTH_JWKS_URL is not set — no identity can be verified");
    if (!env.AUTH_AUDIENCE)
      throw new Error(
        "AUTH_AUDIENCE is not set — a token minted for any other application in the same Access team would be accepted",
      );
  }

  const jwksUrl = env.AUTH_JWKS_URL;
  if (!jwksUrl) return null;

  const token = headerList.get(env.AUTH_HEADER);
  if (!token) return null;

  const { payload } = await jwtVerify(token, keySet(jwksUrl), {
    audience: env.AUTH_AUDIENCE,
    issuer: env.AUTH_ISSUER,
  });

  return payload as IdentityClaims;
}
